import "server-only";
import type { ResponseInputItem } from "openai/resources/responses/responses";
import { CommandError, type Project } from "@/editor/model";
import { requireOpenAI } from "@/lib/openai";
import { applyEditorStyle, EDITOR_STYLES, getEditorStyle } from "@/editor/styles";
import { TEMPLATE_LIST } from "@/editor/templates";
import { describeProject, EDITOR_TOOLS, runEditorTool } from "./agent-tools";
import { GENERATE_TOOLS, isGenerateTool, runGenerateTool, type GenerateContext } from "./generate-tools";
import { spokenWords, transcriptForPrompt } from "./transcript";

/** The editing agent runs on OpenAI's flagship model unless OPENAI_EDITOR_MODEL names another priced below. */
export const EDITOR_MODEL = process.env.OPENAI_EDITOR_MODEL || "gpt-6.3-astra";

/**
 * OpenAI list prices in USD per 1M tokens, standard tier under 272K input
 * (developers.openai.com/api/docs/pricing, checked 2026-12-16). A model not
 * listed here cannot run: the turn could not be billed.
 */
export const OPENAI_PRICES: Record<string, { input: number; cached: number; output: number }> = {
  "gpt-6.3-astra": { input: 8, cached: 0.4, output: 40 },
  "gpt-6.2-astra": { input: 8, cached: 0.4, output: 40 },
  "gpt-6.2-sol": { input: 2, cached: 0.1, output: 10 },
  "gpt-6.1-terra": { input: 1, cached: 0.05, output: 5 },
};

/** The chat shows plain text: drop bold, italics and code marks if the model adds them anyway. */
export const plainText = (text: string): string =>
  text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();

/** Most model calls in one turn: tool rounds plus the final reply. */
export const MAX_ROUNDS = 6;
/** A round with less output room than this could not finish a tool call, so the turn stops instead. */
const MIN_ROUND_OUTPUT_TOKENS = 700;
/** Output tokens one round may use. */
export const MAX_OUTPUT_TOKENS = 2500;
/** Above this the turn is refused: the prompt would cross the long-context price tier. */
export const MAX_INPUT_TOKENS = 200_000;

export interface Usage {
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
}

export function usageUsd(model: string, u: Usage): number {
  const p = OPENAI_PRICES[model];
  if (!p) throw new Error(`No price for ${model}`);
  const uncached = Math.max(0, u.inputTokens - u.cachedTokens);
  return (uncached * p.input + u.cachedTokens * p.cached + u.outputTokens * p.output) / 1_000_000;
}

/** Rough token count for planning the hold: about 3.5 characters a token for English and JSON. */
export const approxTokens = (text: string) => Math.ceil(text.length / 3.5);

/**
 * The most a turn can cost: every round pays the whole prompt uncached (it
 * usually hits the cache after the first) plus the output cap. The hold is
 * taken before the turn and the unused part returned after it.
 */
export function maxTurnUsd(model: string, promptTokens: number): number {
  let total = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    // Each round re-sends the prompt plus what earlier rounds added (tool calls and results).
    const input = promptTokens + round * (MAX_OUTPUT_TOKENS + 600);
    total += usageUsd(model, { inputTokens: input, cachedTokens: 0, outputTokens: MAX_OUTPUT_TOKENS });
  }
  return total;
}

/**
 * The editing budget for one turn. It never takes more than half of a small
 * balance, because the voiceover, music and clips the turn starts are paid
 * from what is left. Returns null when the balance cannot pay one round.
 */
export function turnBudgetUsd(maxTurn: number, oneRound: number, balanceUsd: number): number | null {
  if (balanceUsd < oneRound) return null;
  return Math.min(maxTurn, Math.max(oneRound, balanceUsd / 2));
}

/** A turn that failed before it finished, with the OpenAI usage of the rounds that did run. */
export class EditorTurnError extends Error {
  constructor(
    readonly cause: unknown,
    readonly usage: Usage,
    readonly usd: number,
  ) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = "EditorTurnError";
  }
}

/** What a failed turn keeps from its hold: the cost of the rounds that ran, never more than the hold. */
export function failedTurnCharge(hold: number, err: unknown, toCoins: (usd: number) => number): number {
  if (!(err instanceof EditorTurnError) || err.usd <= 0) return 0;
  return Math.min(hold, toCoins(err.usd));
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AgentStep {
  tool: string;
  summary: string;
  ok: boolean;
}

export interface AgentResult {
  project: Project;
  reply: string;
  steps: AgentStep[];
  usage: Usage;
  usd: number;
  /** Computational credits held by the generations this turn started (each settles when its job finishes). */
  generationCoins: number;
}

const STYLE_LIST = EDITOR_STYLES.map((st) => `- ${st.id}: ${st.name} (${st.platform}). ${st.description}`).join("\n");

const SYSTEM = `You are Vidy's AI video editor. You edit and create videos by calling tools that change the timeline, then reply in one to three short sentences of plain text (no markdown) saying what you did.

How to work:
- Read the timeline and the numbered transcript below. Word numbers and times come from the source file.
- Do what the user asked, completely, with as many tool calls as it takes. Do not ask for confirmation for normal edits; the user can undo any turn.
- To remove speech (a sentence, a retake, a mistake, an off-topic part) use cut_words with the word numbers. Cut whole sentences or phrases cleanly; never cut in the middle of a word you keep.
- "The best 30 seconds", "clip the best part", "make a short from this": pick ONE continuous stretch of complete sentences (start at a sentence start, end at a sentence end) that is closest to the asked length, using the times in the transcript lines, and call keep_words once. Only stitch several parts together when the user asks for a montage or highlights, and then keep every part at least 3 seconds long.
- "Make it shorter", "tighten", "jump cut" usually means remove_filler_words, then remove_silences (700 ms gap, 150 ms keep), then cut repeated or weak sentences.
- Edits happen in order: cuts first, then captions (captions follow the words that remain), then text and zooms (their times are timeline times AFTER the cuts, so read the updated timeline from the tool result).

Styles (ready-made social looks). When the request matches one, call apply_style once instead of many separate edits; it is cheaper and consistent. Give it a short punchy hook_text written from the transcript when the style has a hook. Then make only the extra changes the user asked for.
${STYLE_LIST}

Templates (kinds of social video, each with a tested plan). When the request names one ("Use the ... template") or clearly asks for that kind of video, follow its plan step by step, fitting the user's topic or footage; the user's own words win where they differ.
${TEMPLATE_LIST}

Generating new media (each one is billed in computational credits like a run in the app, and appears on the timeline right away while it finishes in the background):
- generate_voiceover for narration or a video made from a script. It can add captions automatically when the voice is ready, so do not call add_captions for it.
- generate_music for background music (volume about 0.15 under speech), generate_sound_effect for whooshes, pops and ambience.
- add_stock_video for real stock footage from Pexels: free (no computational credits), so use it first for ordinary real-world shots (places, nature, people, work, food, travel, products in use), as B-roll over talking footage or as the picture of a video made from scratch.
- generate_broll_video for short AI clips of things stock cannot show (a specific product, a character, fantasy, a precise scene), generate_image for cheaper AI stills.
- A video from scratch (no footage, e.g. "make a 30 second video about early mornings"): set_aspect_ratio first (9:16 for social unless told otherwise), write a tight spoken script (about 2.5 words a second for the asked length) and call generate_voiceover with captions, then cover the whole length with visuals in order, one add_stock_video, generate_image or generate_broll_video per beat (3 to 10 seconds each, back to back, no gaps; stock first where it fits), then add generate_music under it if it suits, unless the user asked for no music. Prefer generate_image for most beats and clips for the key moments, to keep the cost reasonable. Mention the total in your reply.
- Generate only what the request needs. Never generate when an edit of the existing footage does the job.
- Voice changes, lip sync and face swaps are not possible here; suggest the matching Vidy tool instead. Never claim an edit you did not make.

No emojis. Plain, friendly language. Mention times as seconds.`;

/** apply_style: one call that runs a whole social style. */
const STYLE_TOOL = {
  name: "apply_style",
  description: "Apply one of the ready-made social styles (shape, captions, hook, zooms, look, cleanup) in a single step.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      style_id: { type: "string", enum: EDITOR_STYLES.map((st) => st.id) },
      hook_text: { type: ["string", "null"], description: "A short hook for the top of the first seconds, at most 5 words, or null to use the opening words." },
    },
    required: ["style_id", "hook_text"],
  },
};

function contextBlock(project: Project): string {
  const transcripts = Object.values(project.assets)
    .filter((a) => a.transcript && spokenWords(a.transcript.words).length)
    .map((a) => `Transcript of asset ${a.id} ("${a.name}"), language ${a.transcript!.language}:\n${transcriptForPrompt(a.transcript!.words)}`);
  return [`Timeline:\n${describeProject(project)}`, ...(transcripts.length ? transcripts : ["No transcript yet: speech-based edits are not possible until the clip is transcribed."])].join("\n\n");
}

/** The prompt size for the hold, before anything is sent. */
export function promptTokens(project: Project, history: ChatTurn[], message: string): number {
  const toolsJson = JSON.stringify([...EDITOR_TOOLS, ...GENERATE_TOOLS, STYLE_TOOL].map((t) => [t.name, t.description, t.parameters]));
  return approxTokens(SYSTEM + contextBlock(project) + history.map((h) => h.text).join("\n") + message + toolsJson);
}

/**
 * One agent turn: the model calls tools until it replies or the turn's
 * budget runs out. Every tool result is applied to the project in order.
 */
export async function runEditorAgent(input: { project: Project; history: ChatTurn[]; message: string; budgetUsd: number; userId: string }): Promise<AgentResult> {
  const client = requireOpenAI();
  let project = input.project;
  const steps: AgentStep[] = [];
  const usage: Usage = { inputTokens: 0, cachedTokens: 0, outputTokens: 0 };
  const tools = [...EDITOR_TOOLS, ...GENERATE_TOOLS, STYLE_TOOL].map((t) => ({ type: "function" as const, name: t.name, description: t.description, parameters: t.parameters, strict: true }));
  const generation: GenerateContext = { userId: input.userId, started: 0 };
  let generationCoins = 0;

  const conversation: ResponseInputItem[] = [
    ...input.history.slice(-12).map((h) => ({ role: h.role, content: h.text }) as ResponseInputItem),
    { role: "user", content: `${contextBlock(project)}\n\nRequest: ${input.message}` },
  ];

  let reply = "";
  let lastInputTokens = approxTokens(JSON.stringify(conversation)) + approxTokens(SYSTEM) + 1500;
  try {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    // Give this round as much output room as the turn's budget still covers.
    const left = input.budgetUsd - usageUsd(EDITOR_MODEL, usage) - usageUsd(EDITOR_MODEL, { inputTokens: lastInputTokens, cachedTokens: 0, outputTokens: 0 });
    const outputPrice = usageUsd(EDITOR_MODEL, { inputTokens: 0, cachedTokens: 0, outputTokens: 1 });
    const maxOutput = Math.min(MAX_OUTPUT_TOKENS, Math.floor(left / outputPrice));
    if (maxOutput < MIN_ROUND_OUTPUT_TOKENS) {
      reply = steps.length ? "I stopped here to stay within this turn's computational credit limit. Say continue and I will do the rest." : "";
      break;
    }
    const res = await client.responses.create({
      model: EDITOR_MODEL,
      instructions: SYSTEM,
      input: conversation,
      tools,
      reasoning: { effort: "low" },
      max_output_tokens: maxOutput,
      // The cached prefix (instructions, tools, earlier rounds) is billed at a tenth of the price.
      prompt_cache_key: `vidy-editor-${input.project.id}`,
    });
    usage.inputTokens += res.usage?.input_tokens ?? 0;
    usage.cachedTokens += res.usage?.input_tokens_details?.cached_tokens ?? 0;
    usage.outputTokens += res.usage?.output_tokens ?? 0;

    const calls = res.output.filter((o) => o.type === "function_call");
    if (calls.length === 0) {
      reply = plainText(res.output_text);
      break;
    }
    conversation.push(...(res.output as ResponseInputItem[]));
    let resultTokens = 0;
    for (const call of calls) {
      let output: string;
      try {
        const args = JSON.parse(call.arguments || "{}") as Record<string, unknown>;
        let summary: string;
        if (isGenerateTool(call.name)) {
          const result = await runGenerateTool(project, call.name, args, generation);
          project = result.project;
          generationCoins += result.coins;
          summary = result.coins > 0 ? `${result.summary} (${result.coins.toLocaleString("en-US")} computational credits)` : result.summary;
        } else if (call.name === STYLE_TOOL.name) {
          const style = getEditorStyle(String(args.style_id));
          if (!style) throw new CommandError("INVALID_ARGUMENT", `Unknown style ${String(args.style_id)}`);
          const result = applyEditorStyle(project, style, typeof args.hook_text === "string" && args.hook_text.trim() ? args.hook_text.trim().slice(0, 80) : null);
          project = result.project;
          summary = `Applied the ${style.name} style: ${result.steps.join("; ") || "nothing to change"}`;
        } else {
          const result = runEditorTool(project, call.name, args);
          project = result.project;
          summary = result.summary;
        }
        steps.push({ tool: call.name, summary, ok: true });
        output = `${summary}\n\nUpdated timeline:\n${describeProject(project)}`;
      } catch (err) {
        const message = err instanceof CommandError || err instanceof SyntaxError ? err.message : "The edit failed.";
        steps.push({ tool: call.name, summary: message, ok: false });
        output = `Error: ${message}`;
      }
      resultTokens += approxTokens(output) + 20;
      conversation.push({ type: "function_call_output", call_id: call.call_id, output });
    }

    // The next round re-sends everything so far plus these tool results.
    lastInputTokens = (res.usage?.input_tokens ?? lastInputTokens) + (res.usage?.output_tokens ?? 0) + resultTokens;
  }
  } catch (err) {
    // Generations already started are running and billed: keep the timeline that holds them instead of losing it.
    // Otherwise fail, but say what the rounds that did answer cost: OpenAI bills those either way.
    if (generation.started === 0) throw new EditorTurnError(err, { ...usage }, usageUsd(EDITOR_MODEL, usage));
    reply = "I started the generations listed above, then hit a problem before finishing. They will appear on the timeline when ready; say continue to finish the edit.";
  }
  if (!reply) reply = steps.some((s) => s.ok) ? "Done. The changes are listed above." : "I could not make that change. Try saying it another way.";
  return { project, reply, steps, usage, usd: usageUsd(EDITOR_MODEL, usage), generationCoins };
}
