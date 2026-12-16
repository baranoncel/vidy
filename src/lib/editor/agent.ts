import "server-only";
import type { ResponseInputItem } from "openai/resources/responses/responses";
import { CommandError, type Project } from "@/editor/model";
import { requireOpenAI } from "@/lib/openai";
import { describeProject, EDITOR_TOOLS, runEditorTool } from "./agent-tools";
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
}

const SYSTEM = `You are Vidy's AI video editor. You edit the user's video by calling tools that change the timeline, then reply in one to three short sentences saying what you changed.

How to work:
- Read the timeline and the numbered transcript below. Word numbers and times come from the source file.
- Do what the user asked, completely, with as many tool calls as it takes. Do not ask for confirmation for normal edits; the user can undo any turn.
- To remove speech (a sentence, a retake, a mistake, an off-topic part) use cut_words with the word numbers. Cut whole sentences or phrases cleanly; never cut in the middle of a word you keep.
- "Make it shorter", "tighten", "jump cut" usually means remove_filler_words, then remove_silences (700 ms gap, 150 ms keep), then cut repeated or weak sentences.
- For social video (TikTok, Reels, Shorts): set_aspect_ratio 9:16 cover, bold captions (bold-pop or karaoke, 2-3 words per line, around 5% of canvas height, middle or bottom), a short hook text at the top for the first 2-3 seconds, and punch-in zooms on key moments.
- Edits happen in order: cuts first, then captions (captions follow the words that remain), then text and zooms (their times are timeline times AFTER the cuts, so read the updated timeline from the tool result).
- If something cannot be done with the tools (adding music, B-roll, voice changes, generating new footage), say so plainly and suggest what the user can do in Vidy instead. Never claim an edit you did not make.
- No emojis. Plain, friendly language. Mention times as seconds.`;

function contextBlock(project: Project): string {
  const transcripts = Object.values(project.assets)
    .filter((a) => a.transcript && spokenWords(a.transcript.words).length)
    .map((a) => `Transcript of asset ${a.id} ("${a.name}"), language ${a.transcript!.language}:\n${transcriptForPrompt(a.transcript!.words)}`);
  return [`Timeline:\n${describeProject(project)}`, ...(transcripts.length ? transcripts : ["No transcript yet: speech-based edits are not possible until the clip is transcribed."])].join("\n\n");
}

/** The prompt size for the hold, before anything is sent. */
export function promptTokens(project: Project, history: ChatTurn[], message: string): number {
  const toolsJson = JSON.stringify(EDITOR_TOOLS.map((t) => [t.name, t.description, t.parameters]));
  return approxTokens(SYSTEM + contextBlock(project) + history.map((h) => h.text).join("\n") + message + toolsJson);
}

/**
 * One agent turn: the model calls tools until it replies or the turn's
 * budget runs out. Every tool result is applied to the project in order.
 */
export async function runEditorAgent(input: { project: Project; history: ChatTurn[]; message: string; budgetUsd: number }): Promise<AgentResult> {
  const client = requireOpenAI();
  let project = input.project;
  const steps: AgentStep[] = [];
  const usage: Usage = { inputTokens: 0, cachedTokens: 0, outputTokens: 0 };
  const tools = EDITOR_TOOLS.map((t) => ({ type: "function" as const, name: t.name, description: t.description, parameters: t.parameters, strict: true }));

  const conversation: ResponseInputItem[] = [
    ...input.history.slice(-12).map((h) => ({ role: h.role, content: h.text }) as ResponseInputItem),
    { role: "user", content: `${contextBlock(project)}\n\nRequest: ${input.message}` },
  ];

  let reply = "";
  let lastInputTokens = approxTokens(JSON.stringify(conversation)) + approxTokens(SYSTEM) + 1500;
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
      reply = res.output_text.trim();
      break;
    }
    conversation.push(...(res.output as ResponseInputItem[]));
    let resultTokens = 0;
    for (const call of calls) {
      let output: string;
      try {
        const args = JSON.parse(call.arguments || "{}") as Record<string, unknown>;
        const result = runEditorTool(project, call.name, args);
        project = result.project;
        steps.push({ tool: call.name, summary: result.summary, ok: true });
        output = `${result.summary}\n\nUpdated timeline:\n${describeProject(project)}`;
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
  if (!reply) reply = steps.some((s) => s.ok) ? "Done. The changes are listed above." : "I could not make that change. Try saying it another way.";
  return { project, reply, steps, usage, usd: usageUsd(EDITOR_MODEL, usage) };
}
