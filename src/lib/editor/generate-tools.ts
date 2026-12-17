import "server-only";
/**
 * Agent tools that make new media with fal: a voiceover, music, a sound
 * effect, a B-roll clip or a picture. Each starts a normal tool job (billed
 * like a run from the tool page, refunded if it fails), adds the asset with a
 * placeholder and places it on the timeline right away. The editor in the
 * browser polls the job and swaps in the finished file.
 */
import { importStockVideo, searchStockVideos, stockConfigured, type StockClip } from "@/lib/stock/pexels";
import { CAPTION_PRESETS, CommandError, addAsset, addItem, addTrack, newMediaItem, type Project } from "@/editor/model";
import { InsufficientCoinsError } from "@/lib/coins";
import { ToolInputError, submitToolJob } from "@/lib/tools/run-tool";

export const GENERATING_SRC = "/editor/generating.svg";

/** Most generations one agent turn may start, so one sentence can't queue a huge bill. */
export const MAX_GENERATIONS_PER_TURN = 12;

const VOICES = ["Aria", "Roger", "Sarah", "Laura", "Charlie", "George", "Callum", "River", "Liam", "Charlotte", "Alice", "Matilda", "Will", "Jessica", "Eric", "Chris", "Brian", "Daniel", "Lily", "Bill"] as const;
const BROLL_SECONDS = [3, 5, 8, 10] as const;

/** The models the agent uses: good quality at a low price per second. */
export const GENERATION_MODELS = {
  voiceover: { toolId: "text-to-speech", slug: "fal-ai/elevenlabs/tts/multilingual-v2" },
  music: { toolId: "ai-music-generator", slug: "fal-ai/elevenlabs/music" },
  sound: { toolId: "sound-effects-generator", slug: "elevenlabs/sound-effects/v3" },
  video: { toolId: "text-to-video", slug: "kling/v4/flash/text-to-video" },
  image: { toolId: "ai-image-generator", slug: "blackforestlabs/flux-3.1/fast/text-to-image" },
} as const;

export interface GenerateContext {
  userId: string;
  /** Generations started so far in this turn. */
  started: number;
  /** Stock clips already placed this turn, so the same shot is not used twice. */
  stockUsed?: Set<number>;
}

export interface GenerateResult {
  project: Project;
  summary: string;
  coins: number;
}

type Args = Record<string, unknown>;

interface GenerateTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  run: (project: Project, args: Args, ctx: GenerateContext) => Promise<GenerateResult>;
}

const text = (v: unknown, name: string, max: number): string => {
  if (typeof v !== "string" || !v.trim()) throw new CommandError("INVALID_ARGUMENT", `${name} is required`);
  return v.trim().slice(0, max);
};
const number = (v: unknown, name: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new CommandError("INVALID_ARGUMENT", `${name} must be a number`);
  return Math.min(max, Math.max(min, v));
};
const ms = (seconds: number) => Math.round(seconds * 1000);

/** The fal aspect closest to the canvas. */
export function nearestAspect(project: Project): "16:9" | "9:16" | "1:1" {
  const r = project.width / project.height;
  if (r > 1.2) return "16:9";
  if (r < 0.83) return "9:16";
  return "1:1";
}

/** A spoken script runs at about 2.5 words a second; the real length replaces this when the file arrives. */
export function estimateSpeechMs(script: string): number {
  const words = script.split(/\s+/).filter(Boolean).length;
  return Math.max(1500, Math.round((words / 2.5) * 1000));
}

/** Tells the agent what it can still do, so a short balance ends in a cheaper edit, not a dead end. */
export function outOfCreditsMessage(kind: keyof typeof GENERATION_MODELS, err: { required: number; balance: number }): string {
  const price = `This ${kind} needs ${err.required} computational credits and ${err.balance} are left.`;
  if (kind === "video") return `${price} Use generate_image for this beat instead (it costs far less), and tell the user AI clips need more credits from Billing.`;
  return `${price} Finish with what is already on the timeline and tell the user to add credits in Billing for the rest.`;
}

async function start(ctx: GenerateContext, kind: keyof typeof GENERATION_MODELS, values: Record<string, unknown>) {
  if (ctx.started >= MAX_GENERATIONS_PER_TURN) {
    throw new CommandError("OUT_OF_RANGE", `This turn already started ${MAX_GENERATIONS_PER_TURN} generations. Ask the user to continue in a new message.`);
  }
  const { toolId, slug } = GENERATION_MODELS[kind];
  try {
    const job = await submitToolJob({ userId: ctx.userId, toolId, modelSlug: slug, values });
    ctx.started += 1;
    return job;
  } catch (err) {
    if (err instanceof ToolInputError) throw new CommandError("INVALID_ARGUMENT", Object.values(err.fieldErrors).join(" "));
    if (err instanceof InsufficientCoinsError) throw new CommandError("OUT_OF_RANGE", outOfCreditsMessage(kind, err));
    throw err;
  }
}

/** The track visuals go on: over the main video when there is one, as the main video otherwise. */
function visualTrack(project: Project): { project: Project; trackId: string } {
  // Visuals cover the user's own footage from an overlay; a video built from stock and AI clips stays on one track.
  const isOwnFootage = (assetId: string) => !assetId.startsWith("stock-") && !assetId.startsWith("gen-");
  const hasMain = project.tracks.some((t) => t.kind === "video" && t.items.some((i) => "assetId" in i && isOwnFootage(i.assetId)));
  const kind = hasMain ? "overlay" : "video";
  const existing = project.tracks.findLast((t) => t.kind === kind && !t.locked);
  if (existing) return { project, trackId: existing.id };
  const next = addTrack(project, { kind });
  return { project: next, trackId: next.tracks[next.tracks.length - 1].id };
}

function audioTrack(project: Project): { project: Project; trackId: string } {
  const existing = project.tracks.findLast((t) => t.kind === "audio" && !t.locked);
  if (existing) return { project, trackId: existing.id };
  const next = addTrack(project, { kind: "audio" });
  return { project: next, trackId: next.tracks[next.tracks.length - 1].id };
}

function placeAudio(project: Project, input: { jobId: string; name: string; durationMs: number; startMs: number; volume: number; autoCaptions?: (typeof CAPTION_PRESETS)[number] }): Project {
  const assetId = `gen-${input.jobId}`;
  let next = addAsset(project, {
    asset: { id: assetId, kind: "audio", name: input.name.slice(0, 300), src: GENERATING_SRC, durationMs: input.durationMs, hasAudio: true, generationJobId: input.jobId, ...(input.autoCaptions ? { autoCaptions: input.autoCaptions } : {}) },
  });
  const track = audioTrack(next);
  next = track.project;
  return addItem(next, { item: newMediaItem({ assetId, duration: input.durationMs, start: input.startMs, volume: input.volume }), trackId: track.trackId, placement: "new-track" });
}

function placeVisual(project: Project, input: { jobId: string; kind: "video" | "image"; name: string; durationMs: number; startMs: number }): Project {
  const assetId = `gen-${input.jobId}`;
  let next = addAsset(project, {
    asset: {
      id: assetId,
      kind: input.kind,
      name: input.name.slice(0, 300),
      src: GENERATING_SRC,
      width: project.width,
      height: project.height,
      ...(input.kind === "video" ? { durationMs: input.durationMs, hasAudio: false } : {}),
      generationJobId: input.jobId,
    },
  });
  const track = visualTrack(next);
  next = track.project;
  return addItem(next, { item: newMediaItem({ assetId, duration: input.durationMs, start: input.startMs, fit: "cover", muted: true }), trackId: track.trackId, placement: "new-track" });
}

const firstWords = (s: string, n = 6) => s.split(/\s+/).slice(0, n).join(" ");

/** Most stock clips one turn may add. */
const MAX_STOCK_PER_TURN = 12;

/** Places a finished stock clip: over the main video as B-roll, or as the picture when there is none. */
function placeStock(project: Project, clip: StockClip, input: { name: string; startMs: number; durationMs: number }): Project {
  const assetId = `stock-${clip.id}`;
  let next = project.assets[assetId]
    ? project
    : addAsset(project, { asset: { id: assetId, kind: "video", name: input.name.slice(0, 300), src: clip.src, width: clip.width, height: clip.height, durationMs: clip.durationMs, hasAudio: false } });
  const track = visualTrack(next);
  next = track.project;
  return addItem(next, { item: newMediaItem({ assetId, duration: Math.min(input.durationMs, clip.durationMs), start: input.startMs, fit: "cover", muted: true }), trackId: track.trackId, placement: "new-track" });
}

export const GENERATE_TOOLS: GenerateTool[] = [
  {
    name: "add_stock_video",
    description:
      "Find a real stock video clip (Pexels, free, no computational credits) for a short search phrase and place it on the timeline: as B-roll over talking footage, or as the picture of a video made from scratch. Prefer this over generate_broll_video for ordinary real-world shots (city, nature, office, people working, food, travel); use AI clips only for things stock cannot show. One call per shot.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: { type: "string", description: "2 to 4 plain English words for a common, filmable shot: the subject plus a simple setting or action, e.g. 'sunrise over mountains', 'barista pouring latte', 'bee on flower'. Stock libraries rarely have narrow details or abstract ideas, so name what a camera would see." },
        start_seconds: { type: "number", description: "Timeline time where the clip starts." },
        seconds: { type: "number", description: "How long it shows, 1 to 20." },
      },
      required: ["query", "start_seconds", "seconds"],
    },
    run: async (project, args, ctx) => {
      if (!stockConfigured()) throw new CommandError("NOT_FOUND", "Stock footage is not available right now. Use generate_image or generate_broll_video instead.");
      const used = (ctx.stockUsed ??= new Set());
      if (used.size >= MAX_STOCK_PER_TURN) throw new CommandError("OUT_OF_RANGE", `This turn already added ${MAX_STOCK_PER_TURN} stock clips.`);
      const query = text(args.query, "query", 80);
      const seconds = number(args.seconds, "seconds", 1, 20);
      const orientation = project.height > project.width * 1.1 ? "portrait" : project.width > project.height * 1.1 ? "landscape" : "square";
      const found = await searchStockVideos(query, orientation, seconds, used);
      if (!found.length) throw new CommandError("NOT_FOUND", `No stock clip found for "${query}". Try a simpler phrase.`);
      const clip = await importStockVideo(found[0]);
      used.add(clip.id);
      const shown = Math.min(ms(seconds), clip.durationMs);
      return {
        project: placeStock(project, clip, { name: `Stock: ${query} (${clip.creator} on Pexels)`, startMs: ms(number(args.start_seconds, "start_seconds", 0, 3600)), durationMs: shown }),
        summary: `Added a stock clip of ${query} (${(shown / 1000).toFixed(1)} s, ${clip.creator} on Pexels)`,
        coins: 0,
      };
    },
  },
  {
    name: "generate_voiceover",
    description:
      "Generate a spoken voiceover from a script (ElevenLabs) and place it on an audio track. Use for videos made from scratch or narration over footage. About 2.5 words per second. When captions is not none, word-timed captions are added automatically once the voice is ready.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        script: { type: "string", description: "Exactly what is spoken. No stage directions." },
        voice: { type: "string", enum: [...VOICES] },
        start_seconds: { type: "number", description: "Timeline time where the voice starts." },
        captions: { type: "string", enum: ["none", ...CAPTION_PRESETS] },
      },
      required: ["script", "voice", "start_seconds", "captions"],
    },
    run: async (project, args, ctx) => {
      const script = text(args.script, "script", 5000);
      const voice = VOICES.includes(args.voice as (typeof VOICES)[number]) ? (args.voice as string) : "Aria";
      const startMs = ms(number(args.start_seconds, "start_seconds", 0, 3600));
      const captions = CAPTION_PRESETS.includes(args.captions as (typeof CAPTION_PRESETS)[number]) ? (args.captions as (typeof CAPTION_PRESETS)[number]) : undefined;
      const job = await start(ctx, "voiceover", { text: script, voice, speed: 1 });
      const durationMs = estimateSpeechMs(script);
      return {
        project: placeAudio(project, { jobId: job.jobId, name: `Voiceover: ${firstWords(script)}`, durationMs, startMs, volume: 1, autoCaptions: captions }),
        summary: `Generating a voiceover with ${voice} (about ${Math.round(durationMs / 1000)} s)`,
        coins: job.estCoins,
      };
    },
  },
  {
    name: "generate_music",
    description: "Generate an original music track (ElevenLabs Music) and place it under the video from start_seconds, quiet enough for speech. Describe genre, instruments, mood and pace.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        description: { type: "string" },
        seconds: { type: "number", description: "10 to 180. Usually the video's length." },
        start_seconds: { type: "number" },
        volume: { type: "number", description: "0.05 to 1. Around 0.15 under speech, 0.6 without speech." },
        instrumental: { type: "boolean" },
      },
      required: ["description", "seconds", "start_seconds", "volume", "instrumental"],
    },
    run: async (project, args, ctx) => {
      const description = text(args.description, "description", 450);
      const seconds = Math.round(number(args.seconds, "seconds", 10, 180) / 5) * 5 || 10;
      const job = await start(ctx, "music", { prompt: description, length: seconds, instrumental: args.instrumental !== false });
      return {
        project: placeAudio(project, { jobId: job.jobId, name: `Music: ${firstWords(description)}`, durationMs: ms(seconds), startMs: ms(number(args.start_seconds, "start_seconds", 0, 3600)), volume: number(args.volume, "volume", 0.05, 1) }),
        summary: `Generating ${seconds} s of music`,
        coins: job.estCoins,
      };
    },
  },
  {
    name: "generate_sound_effect",
    description: "Generate a sound effect (whoosh, pop, ding, ambience...) and place it at a time.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        description: { type: "string" },
        start_seconds: { type: "number" },
        seconds: { type: "number", description: "1 to 30" },
      },
      required: ["description", "start_seconds", "seconds"],
    },
    run: async (project, args, ctx) => {
      const description = text(args.description, "description", 450);
      const seconds = Math.round(number(args.seconds, "seconds", 1, 30) * 2) / 2;
      const job = await start(ctx, "sound", { text: description, length: seconds, loop: false });
      return {
        project: placeAudio(project, { jobId: job.jobId, name: `Sound: ${firstWords(description)}`, durationMs: ms(seconds), startMs: ms(number(args.start_seconds, "start_seconds", 0, 3600)), volume: 0.8 }),
        summary: `Generating the sound "${firstWords(description, 4)}" at ${number(args.start_seconds, "start_seconds", 0, 3600).toFixed(1)} s`,
        coins: job.estCoins,
      };
    },
  },
  {
    name: "generate_broll_video",
    description:
      "Generate a short AI video clip (Kling 4.0 Flash, no sound) in the canvas shape and place it full-frame from start_seconds: over the main video as B-roll, or as the main picture when there is no footage. Write a vivid visual prompt: subject, action, setting, camera, light.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        prompt: { type: "string" },
        start_seconds: { type: "number" },
        seconds: { type: "integer", enum: [...BROLL_SECONDS] },
      },
      required: ["prompt", "start_seconds", "seconds"],
    },
    run: async (project, args, ctx) => {
      const prompt = text(args.prompt, "prompt", 2000);
      const seconds = BROLL_SECONDS.includes(args.seconds as (typeof BROLL_SECONDS)[number]) ? (args.seconds as number) : 5;
      const startSeconds = number(args.start_seconds, "start_seconds", 0, 3600);
      const job = await start(ctx, "video", { prompt, duration: String(seconds), aspect: nearestAspect(project) });
      return {
        project: placeVisual(project, { jobId: job.jobId, kind: "video", name: `Clip: ${firstWords(prompt)}`, durationMs: ms(seconds), startMs: ms(startSeconds) }),
        summary: `Generating a ${seconds} s clip at ${startSeconds.toFixed(1)} s: ${firstWords(prompt, 8)}`,
        coins: job.estCoins,
      };
    },
  },
  {
    name: "generate_image",
    description: "Generate a picture (FLUX 3.1 Fast) in the canvas shape and show it full-frame from start_seconds for seconds. Cheaper than a video clip; good for illustrations, product shots and quick cutaways.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        prompt: { type: "string" },
        start_seconds: { type: "number" },
        seconds: { type: "number", description: "1 to 15" },
      },
      required: ["prompt", "start_seconds", "seconds"],
    },
    run: async (project, args, ctx) => {
      const prompt = text(args.prompt, "prompt", 2000);
      const startSeconds = number(args.start_seconds, "start_seconds", 0, 3600);
      const seconds = number(args.seconds, "seconds", 1, 15);
      const job = await start(ctx, "image", { prompt, aspect: nearestAspect(project), resolution: "1k" });
      return {
        project: placeVisual(project, { jobId: job.jobId, kind: "image", name: `Picture: ${firstWords(prompt)}`, durationMs: ms(seconds), startMs: ms(startSeconds) }),
        summary: `Generating a picture at ${startSeconds.toFixed(1)} s: ${firstWords(prompt, 8)}`,
        coins: job.estCoins,
      };
    },
  },
];

export const isGenerateTool = (name: string) => GENERATE_TOOLS.some((t) => t.name === name);

export async function runGenerateTool(project: Project, name: string, args: Args, ctx: GenerateContext): Promise<GenerateResult> {
  const tool = GENERATE_TOOLS.find((t) => t.name === name);
  if (!tool) throw new CommandError("NOT_FOUND", `Unknown tool ${name}`);
  return tool.run(project, args, ctx);
}
