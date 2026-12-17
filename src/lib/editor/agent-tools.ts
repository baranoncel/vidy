/**
 * The editing agent's tools. Each tool is a JSON schema the model sees and a
 * pure function that applies editor commands (src/editor/model) to a project.
 * A tool never half-applies: it returns a new valid project or throws, and the
 * agent loop reports the error back to the model.
 */
import {
  ASPECT_PRESETS,
  CAPTION_PRESETS,
  CommandError,
  DEFAULT_CAPTION_STYLE,
  addItem,
  cutSourceRanges,
  cutTimelineRanges,
  deleteItems,
  generateCaptions,
  newTextItem,
  projectDurationMs,
  removeTrack,
  setCanvas,
  splitItem,
  updateItem,
  updateTrack,
  type Asset,
  type AspectPreset,
  type CaptionStyle,
  type MediaItem,
  type Project,
  type TextItem,
} from "@/editor/model";
import { itemEnd } from "@/editor/model/time";
import type { TimeRange } from "@/editor/model/types";
import { decodeEnvelope } from "./envelope";
import { fillerRanges, keepSpanCuts, silenceRanges, spokenWords, wordSpan, type CutContext } from "./transcript";

export interface ToolResult {
  project: Project;
  /** One line for the user, e.g. "Removed 14 filler words (3.2 s)". */
  summary: string;
}

type Args = Record<string, unknown>;

interface EditorTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  run: (project: Project, args: Args) => ToolResult;
}

/* Helpers ----------------------------------------------------------------- */

const num = (v: unknown, name: string): number => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new CommandError("INVALID_ARGUMENT", `${name} must be a number`);
  return v;
};
const str = (v: unknown, name: string): string => {
  if (typeof v !== "string") throw new CommandError("INVALID_ARGUMENT", `${name} must be a string`);
  return v;
};
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const totalMs = (ranges: { startMs: number; endMs: number }[]) => ranges.reduce((s, r) => s + (r.endMs - r.startMs), 0);

/** Every media clip that plays a video or audio file, in timeline order. */
function mediaClips(project: Project): MediaItem[] {
  return project.tracks
    .filter((t) => !t.locked && (t.kind === "video" || t.kind === "audio" || t.kind === "overlay"))
    .flatMap((t) => t.items)
    .filter((i): i is MediaItem => i.type === "media")
    .sort((a, b) => a.start - b.start);
}

/** Clips of the user's own footage: generated voiceovers, music, sounds and B-roll are left alone by speed, volume and fades. */
function footageClips(project: Project): MediaItem[] {
  return mediaClips(project).filter((c) => !c.assetId.startsWith("gen-"));
}

/** Visual clips (video and image assets). */
function visualClips(project: Project): MediaItem[] {
  return mediaClips(project).filter((c) => project.assets[c.assetId]?.kind !== "audio");
}

function transcribedAssets(project: Project) {
  return Object.values(project.assets).filter((a) => a.transcript && a.transcript.words.length > 0);
}

function requireTranscribed(project: Project, assetId?: unknown) {
  const assets = transcribedAssets(project);
  if (assets.length === 0) throw new CommandError("NOT_FOUND", "No clip has a transcript yet. Ask the user to wait for transcription to finish.");
  if (assetId === undefined) return assets;
  const one = assets.find((a) => a.id === assetId);
  if (!one) throw new CommandError("NOT_FOUND", `Asset "${String(assetId)}" has no transcript`);
  return [one];
}

/** What a speech cut needs to land cleanly: the source length and its loudness. */
function cutContext(asset: Asset): CutContext {
  return { durationMs: asset.durationMs, envelope: decodeEnvelope(asset.envelope) };
}

/** A clip this short after a cut is never wanted: it is a stray breath, click or the edge of a word. */
const SLIVER_MS = 350;

/**
 * Removes the slivers a cut can leave behind (clips under SLIVER_MS that do
 * not hold one whole spoken word), closing the gap on every track so captions
 * stay in sync.
 */
export function dropSlivers(project: Project): Project {
  const ranges: TimeRange[] = [];
  for (const track of project.tracks) {
    if (track.locked) continue;
    for (const item of track.items) {
      if (item.type !== "media" || item.duration >= SLIVER_MS) continue;
      const asset = project.assets[item.assetId];
      if (!asset || asset.kind === "image" || !asset.transcript) continue;
      const from = item.trimStart;
      const to = item.trimStart + item.duration * item.speed;
      const holdsWord = spokenWords(asset.transcript.words).some((w) => w.startMs >= from && w.endMs <= to);
      if (!holdsWord) ranges.push({ startMs: item.start, endMs: itemEnd(item) });
    }
  }
  return ranges.length ? cutTimelineRanges(project, { ranges }) : project;
}

const TEXT_SIZES = { small: 0.035, medium: 0.05, large: 0.075, xl: 0.11 } as const;
const TEXT_Y = { top: -0.72, center: 0, bottom: 0.68 } as const;

const GRADES = {
  none: { brightness: 1, contrast: 1, saturation: 1, blur: 0, hue: 0 },
  warm: { brightness: 1.03, contrast: 1.05, saturation: 1.12, blur: 0, hue: -8 },
  cool: { brightness: 1, contrast: 1.06, saturation: 0.95, blur: 0, hue: 10 },
  vivid: { brightness: 1.04, contrast: 1.12, saturation: 1.35, blur: 0, hue: 0 },
  cinematic: { brightness: 0.96, contrast: 1.18, saturation: 0.85, blur: 0, hue: 0 },
  bw: { brightness: 1.02, contrast: 1.2, saturation: 0, blur: 0, hue: 0 },
} as const;

/**
 * Replaces any captions with word-timed captions for every transcribed clip,
 * in one caption track with this style. Shared by the agent, the styles and
 * the auto-captions that follow a generated voiceover.
 */
export function applyCaptions(project: Project, style: CaptionStyle): ToolResult {
  let next = project;
  for (const t of project.tracks.filter((t) => t.kind === "caption")) next = removeTrack(next, { trackId: t.id });
  const clips = mediaClips(next).filter((c) => next.assets[c.assetId]?.transcript?.words.length);
  if (clips.length === 0) throw new CommandError("NOT_FOUND", "No clip has a transcript to caption.");
  const before = next.tracks.length;
  next = generateCaptions(next, { clipId: clips[0].id, wordsPerSegment: 8 });
  const trackId = next.tracks[before].id;
  for (const clip of clips.slice(1)) next = generateCaptions(next, { clipId: clip.id, trackId, wordsPerSegment: 8 });
  next = updateTrack(next, { trackId, patch: { captionStyle: style } });
  const count = next.tracks[before].items.length;
  return { project: next, summary: `Added ${style.preset} captions (${count} lines)` };
}

/** Caption style for a preset at a size that reads on this canvas: about 5% of the height, 2-3 words a line when vertical. */
export function captionStyleFor(project: Project, preset: CaptionStyle["preset"], position: CaptionStyle["position"] = "middle"): CaptionStyle {
  const vertical = project.height > project.width;
  return {
    ...DEFAULT_CAPTION_STYLE,
    preset,
    position,
    maxWordsPerLine: vertical ? 3 : 5,
    color: "#ffffff",
    highlightColor: "#DFFF1A",
    fontSize: Math.round(project.height * (vertical ? 0.05 : 0.06)),
  };
}

/* Tools ------------------------------------------------------------------- */

const range = {
  type: "object",
  additionalProperties: false,
  properties: { startMs: { type: "number" }, endMs: { type: "number" } },
  required: ["startMs", "endMs"],
};

export const EDITOR_TOOLS: EditorTool[] = [
  {
    name: "cut_words",
    description:
      "Remove spoken words from the video by their transcript word numbers (inclusive ranges). Use this to delete sentences, retakes, mistakes or off-topic parts. The picture and sound for those words are removed and the gap closes.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        assetId: { type: "string", description: "The asset whose transcript the word numbers refer to." },
        ranges: {
          type: "array",
          items: { type: "object", additionalProperties: false, properties: { fromWord: { type: "integer" }, toWord: { type: "integer" } }, required: ["fromWord", "toWord"] },
        },
      },
      required: ["assetId", "ranges"],
    },
    run: (project, args) => {
      const [asset] = requireTranscribed(project, args.assetId);
      const words = spokenWords(asset.transcript!.words);
      const ranges = (args.ranges as Args[]).map((r) => {
        const from = num(r.fromWord, "fromWord");
        const to = num(r.toWord, "toWord");
        if (from < 0 || to >= words.length || to < from) throw new CommandError("INVALID_ARGUMENT", `Word range ${from}-${to} is outside 0-${words.length - 1}`);
        return wordSpan(words, from, to, cutContext(asset));
      });
      const next = dropSlivers(cutSourceRanges(project, { assetId: asset.id, ranges }));
      const count = (args.ranges as Args[]).reduce((s, r) => s + (Number(r.toWord) - Number(r.fromWord) + 1), 0);
      return { project: next, summary: `Cut ${count} words (${secs(projectDurationMs(project) - projectDurationMs(next))})` };
    },
  },
  {
    name: "keep_words",
    description:
      "Keep only one continuous part of a clip's speech, by transcript word numbers (inclusive), and remove everything before and after it. Use this for 'the best 30 seconds', 'just the part about X' or 'make a clip of ...': pick whole sentences, starting at a sentence start and ending at a sentence end. The cuts land in the silence between words.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        assetId: { type: "string", description: "The asset whose transcript the word numbers refer to." },
        fromWord: { type: "integer" },
        toWord: { type: "integer" },
      },
      required: ["assetId", "fromWord", "toWord"],
    },
    run: (project, args) => {
      const [asset] = requireTranscribed(project, args.assetId);
      const words = spokenWords(asset.transcript!.words);
      const from = num(args.fromWord, "fromWord");
      const to = num(args.toWord, "toWord");
      if (from < 0 || to >= words.length || to < from) throw new CommandError("INVALID_ARGUMENT", `Word range ${from}-${to} is outside 0-${words.length - 1}`);
      if (asset.durationMs === undefined) throw new CommandError("INVALID_ARGUMENT", "This clip has no known length");
      const cuts = keepSpanCuts(words, from, to, { ...cutContext(asset), durationMs: asset.durationMs });
      const next = dropSlivers(cuts.length ? cutSourceRanges(project, { assetId: asset.id, ranges: cuts }) : project);
      return { project: next, summary: `Kept words ${from} to ${to} (${secs(projectDurationMs(next))})` };
    },
  },
  {
    name: "cut_time",
    description: "Remove spans of the TIMELINE (ms from the start of the edited video, not the source file) and close the gaps. Use for cuts that are not tied to words, like a shaky intro.",
    parameters: { type: "object", additionalProperties: false, properties: { ranges: { type: "array", items: range } }, required: ["ranges"] },
    run: (project, args) => {
      const ranges = (args.ranges as Args[]).map((r) => ({ startMs: num(r.startMs, "startMs"), endMs: num(r.endMs, "endMs") }));
      const next = dropSlivers(cutTimelineRanges(project, { ranges }));
      return { project: next, summary: `Cut ${secs(totalMs(ranges))} from the timeline` };
    },
  },
  {
    name: "keep_only",
    description: "Trim the whole edit to one timeline span: everything before startMs and after endMs is removed.",
    parameters: { type: "object", additionalProperties: false, properties: { startMs: { type: "number" }, endMs: { type: "number" } }, required: ["startMs", "endMs"] },
    run: (project, args) => {
      const end = projectDurationMs(project);
      const a = Math.max(0, num(args.startMs, "startMs"));
      const b = Math.min(end, num(args.endMs, "endMs"));
      if (b <= a) throw new CommandError("INVALID_ARGUMENT", "endMs must be after startMs");
      const ranges = [
        ...(b < end ? [{ startMs: b, endMs: end }] : []),
        ...(a > 0 ? [{ startMs: 0, endMs: a }] : []),
      ];
      return { project: ranges.length ? cutTimelineRanges(project, { ranges }) : project, summary: `Kept ${secs(a)} to ${secs(b)}` };
    },
  },
  {
    name: "remove_filler_words",
    description: 'Remove hesitation sounds ("um", "uh", "erm", "hmm") everywhere. Real words like "like" or "so" are kept; cut those with cut_words if needed.',
    parameters: { type: "object", additionalProperties: false, properties: {}, required: [] },
    run: (project) => {
      let next = project;
      let count = 0;
      for (const asset of requireTranscribed(project)) {
        const ranges = fillerRanges(asset.transcript!.words, cutContext(asset));
        count += ranges.length;
        if (ranges.length) next = cutSourceRanges(next, { assetId: asset.id, ranges });
      }
      next = dropSlivers(next);
      const saved = projectDurationMs(project) - projectDurationMs(next);
      return { project: next, summary: count ? `Removed ${count} filler words (${secs(saved)})` : "Found no filler words" };
    },
  },
  {
    name: "remove_silences",
    description: "Remove pauses longer than minGapMs between spoken words (jump-cut style), keeping keepMs of air on each side. 600 to 900 ms suits talking-head videos.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: { minGapMs: { type: "number" }, keepMs: { type: "number" } },
      required: ["minGapMs", "keepMs"],
    },
    run: (project, args) => {
      const minGap = Math.max(200, num(args.minGapMs, "minGapMs"));
      const keep = Math.min(minGap / 2 - 1, Math.max(0, num(args.keepMs, "keepMs")));
      let next = project;
      let count = 0;
      for (const asset of requireTranscribed(project)) {
        const ranges = silenceRanges(asset.transcript!.words, minGap, keep, asset.durationMs);
        count += ranges.length;
        if (ranges.length) next = cutSourceRanges(next, { assetId: asset.id, ranges });
      }
      next = dropSlivers(next);
      const saved = projectDurationMs(project) - projectDurationMs(next);
      return { project: next, summary: count ? `Removed ${count} pauses (${secs(saved)})` : "Found no pauses that long" };
    },
  },
  {
    name: "add_captions",
    description: "Add word-timed captions from the transcript (replaces existing captions). Presets: clean (simple), bold-pop (large, word pops), karaoke (highlights the spoken word), boxed (text on a dark box).",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        preset: { type: "string", enum: [...CAPTION_PRESETS] },
        position: { type: "string", enum: ["bottom", "middle", "top"] },
        maxWordsPerLine: { type: "integer", description: "1 to 8. 2-4 for vertical social video." },
        color: { type: "string", description: "Text color, e.g. #ffffff" },
        highlightColor: { type: "string", description: "Color of the word being spoken, e.g. #DFFF1A" },
        fontSize: { type: "number", description: "Pixels on the canvas. Around 4-6% of the canvas height." },
      },
      required: ["preset", "position", "maxWordsPerLine", "color", "highlightColor", "fontSize"],
    },
    run: (project, args) => {
      const style: CaptionStyle = {
        ...DEFAULT_CAPTION_STYLE,
        preset: str(args.preset, "preset") as CaptionStyle["preset"],
        position: str(args.position, "position") as CaptionStyle["position"],
        maxWordsPerLine: Math.min(8, Math.max(1, Math.round(num(args.maxWordsPerLine, "maxWordsPerLine")))),
        color: str(args.color, "color"),
        highlightColor: str(args.highlightColor, "highlightColor"),
        fontSize: Math.min(400, Math.max(12, num(args.fontSize, "fontSize"))),
      };
      return applyCaptions(project, style);
    },
  },
  {
    name: "remove_captions",
    description: "Remove all captions.",
    parameters: { type: "object", additionalProperties: false, properties: {}, required: [] },
    run: (project) => {
      let next = project;
      for (const t of project.tracks.filter((t) => t.kind === "caption")) next = removeTrack(next, { trackId: t.id });
      return { project: next, summary: "Removed captions" };
    },
  },
  {
    name: "set_aspect_ratio",
    description: "Change the video shape. 9:16 for TikTok, Reels and Shorts; 1:1 square; 4:5 feed; 16:9 YouTube. fit 'cover' fills the frame by cropping, 'contain' shows the whole picture with bars.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: { aspect: { type: "string", enum: Object.keys(ASPECT_PRESETS) }, fit: { type: "string", enum: ["cover", "contain"] } },
      required: ["aspect", "fit"],
    },
    run: (project, args) => {
      const aspect = str(args.aspect, "aspect") as AspectPreset;
      const size = ASPECT_PRESETS[aspect];
      if (!size) throw new CommandError("INVALID_ARGUMENT", `Unknown aspect ${aspect}`);
      const fit = str(args.fit, "fit") as MediaItem["fit"];
      let next = setCanvas(project, { width: size.width, height: size.height });
      for (const clip of visualClips(next)) next = updateItem(next, { itemId: clip.id, patch: { fit } });
      return { project: next, summary: `Changed the shape to ${aspect} (${fit === "cover" ? "fills the frame" : "whole picture"})` };
    },
  },
  {
    name: "add_text",
    description: "Add a text overlay such as a title, hook, label or call to action.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        text: { type: "string" },
        startMs: { type: "number" },
        durationMs: { type: "number" },
        position: { type: "string", enum: ["top", "center", "bottom"] },
        size: { type: "string", enum: ["small", "medium", "large", "xl"] },
        color: { type: "string" },
        backgroundColor: { type: ["string", "null"], description: "Box behind the text, or null for none." },
        animation: { type: "string", enum: ["none", "fade", "pop", "slide-up", "typewriter"] },
      },
      required: ["text", "startMs", "durationMs", "position", "size", "color", "backgroundColor", "animation"],
    },
    run: (project, args) => {
      const text = str(args.text, "text").slice(0, 500);
      const start = Math.max(0, Math.round(num(args.startMs, "startMs")));
      const duration = Math.max(300, Math.round(num(args.durationMs, "durationMs")));
      const size = TEXT_SIZES[str(args.size, "size") as keyof typeof TEXT_SIZES] ?? TEXT_SIZES.large;
      const y = TEXT_Y[str(args.position, "position") as keyof typeof TEXT_Y] ?? 0;
      const animation = str(args.animation, "animation") as NonNullable<TextItem["animationIn"]>;
      const bg = typeof args.backgroundColor === "string" && args.backgroundColor ? args.backgroundColor : undefined;
      const draft = newTextItem({
        text,
        start,
        duration,
        style: {
          fontFamily: "Inter, sans-serif",
          fontSize: Math.round(size * Math.min(project.width, project.height) * 1.6),
          fontWeight: 800,
          color: str(args.color, "color"),
          align: "center",
          lineHeight: 1.1,
          letterSpacing: 0,
          ...(bg ? { backgroundColor: bg } : { shadow: { color: "rgba(0,0,0,0.55)", blur: 18, offsetX: 0, offsetY: 4 } }),
        },
        transform: { x: 0, y, scale: 1, rotation: 0, crop: { top: 0, right: 0, bottom: 0, left: 0 } },
        animationIn: animation === "none" ? undefined : animation,
      });
      // Text that overlaps other text keeps its time on another text track; it is never pushed later.
      const next = addItem(project, { item: draft, placement: "new-track" });
      return { project: next, summary: `Added text "${text.slice(0, 40)}" at ${secs(start)}` };
    },
  },
  {
    name: "zoom_segments",
    description:
      "Punch-in zooms for talking-head videos: the clip is split at each range and scaled up inside it (1.1 to 1.3 is subtle to strong). Use on emphasis moments, roughly every 4-10 seconds, never on everything.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: { ranges: { type: "array", items: { ...range, properties: { ...range.properties, scale: { type: "number" } }, required: ["startMs", "endMs", "scale"] } } },
      required: ["ranges"],
    },
    run: (project, args) => {
      let next = project;
      let applied = 0;
      for (const r of args.ranges as Args[]) {
        const a = Math.round(num(r.startMs, "startMs"));
        const b = Math.round(num(r.endMs, "endMs"));
        const scale = Math.min(2, Math.max(1, num(r.scale, "scale")));
        if (b - a < 300) continue;
        for (const cut of [a, b]) {
          const clip = visualClips(next).find((c) => c.start < cut && itemEnd(c) > cut);
          if (clip) next = splitItem(next, { itemId: clip.id, at: cut });
        }
        for (const clip of visualClips(next).filter((c) => c.start >= a && itemEnd(c) <= b)) {
          next = updateItem(next, { itemId: clip.id, patch: { transform: { ...clip.transform, scale } } });
          applied++;
        }
      }
      return { project: next, summary: `Added ${applied} punch-in zoom${applied === 1 ? "" : "s"}` };
    },
  },
  {
    name: "color_grade",
    description: "Apply a color look to every video clip: none, warm, cool, vivid, cinematic or bw (black and white).",
    parameters: { type: "object", additionalProperties: false, properties: { look: { type: "string", enum: Object.keys(GRADES) } }, required: ["look"] },
    run: (project, args) => {
      const look = str(args.look, "look") as keyof typeof GRADES;
      const filters = GRADES[look];
      if (!filters) throw new CommandError("INVALID_ARGUMENT", `Unknown look ${look}`);
      let next = project;
      for (const clip of visualClips(project)) next = updateItem(next, { itemId: clip.id, patch: { filters } });
      return { project: next, summary: look === "none" ? "Removed the color look" : `Applied the ${look === "bw" ? "black and white" : look} look` };
    },
  },
  {
    name: "set_speed",
    description: "Change playback speed of every video and audio clip (0.5 = half speed, 1.25 = a bit faster, max 2). Sound pitch is kept by the player.",
    parameters: { type: "object", additionalProperties: false, properties: { speed: { type: "number" } }, required: ["speed"] },
    run: (project, args) => {
      const speed = Math.min(2, Math.max(0.5, num(args.speed, "speed")));
      let next = project;
      let start = 0;
      // Clips are laid end to end again at the new speed so nothing overlaps.
      for (const clip of footageClips(project).filter((c) => project.tracks.some((t) => t.kind === "video" && t.items.includes(c)))) {
        const duration = Math.max(1, Math.round((clip.duration * clip.speed) / speed));
        next = updateItem(next, { itemId: clip.id, patch: { speed, duration, start } });
        start += duration;
      }
      return { project: next, summary: `Set the speed to ${speed}x` };
    },
  },
  {
    name: "set_volume",
    description: "Set the volume of the original video sound (0 mutes, 1 is unchanged, up to 2). Generated voiceovers and music keep their own volume.",
    parameters: { type: "object", additionalProperties: false, properties: { volume: { type: "number" } }, required: ["volume"] },
    run: (project, args) => {
      const volume = Math.min(2, Math.max(0, num(args.volume, "volume")));
      let next = project;
      for (const clip of footageClips(project)) next = updateItem(next, { itemId: clip.id, patch: { volume, muted: volume === 0 } });
      return { project: next, summary: volume === 0 ? "Muted the original sound" : `Set the volume to ${Math.round(volume * 100)}%` };
    },
  },
  {
    name: "fade",
    description: "Fade the start of the first clip in and the end of the last clip out (picture and sound).",
    parameters: { type: "object", additionalProperties: false, properties: { inMs: { type: "number" }, outMs: { type: "number" } }, required: ["inMs", "outMs"] },
    run: (project, args) => {
      const clips = footageClips(project).filter((c) => project.assets[c.assetId]?.kind !== "audio");
      if (!clips.length) throw new CommandError("NOT_FOUND", "There are no clips to fade.");
      const first = clips[0];
      const last = clips[clips.length - 1];
      let next = updateItem(project, { itemId: first.id, patch: { fadeInMs: Math.min(first.duration, Math.max(0, Math.round(num(args.inMs, "inMs")))) } });
      next = updateItem(next, { itemId: last.id, patch: { fadeOutMs: Math.min(last.duration, Math.max(0, Math.round(num(args.outMs, "outMs")))) } });
      return { project: next, summary: "Added a fade in and out" };
    },
  },
  {
    name: "delete_items",
    description: "Delete timeline items by id (text overlays, captions lines, clips). ripple closes the gap.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: { ids: { type: "array", items: { type: "string" } }, ripple: { type: "boolean" } },
      required: ["ids", "ripple"],
    },
    run: (project, args) => {
      const ids = (args.ids as unknown[]).map((v) => str(v, "id"));
      return { project: deleteItems(project, { ids, ripple: args.ripple === true }), summary: `Deleted ${ids.length} item${ids.length === 1 ? "" : "s"}` };
    },
  },
];

export const EDITOR_TOOL_NAMES = new Set(EDITOR_TOOLS.map((t) => t.name));

/** Applies one tool call. Errors come back as CommandError for the model to read. */
export function runEditorTool(project: Project, name: string, args: Args): ToolResult {
  const tool = EDITOR_TOOLS.find((t) => t.name === name);
  if (!tool) throw new CommandError("INVALID_ARGUMENT", `Unknown tool ${name}`);
  return tool.run(project, args);
}

/** A compact description of the timeline for the model. */
export function describeProject(project: Project): string {
  const lines = [
    `Canvas ${project.width}x${project.height} at ${project.fps} fps, length ${secs(projectDurationMs(project))}.`,
    ...Object.values(project.assets).map(
      (a) =>
        `Asset ${a.id}: ${a.kind} "${a.name}"${a.durationMs ? `, ${secs(a.durationMs)}` : ""}${a.generationJobId ? ", still generating" : a.transcript ? `, transcript ${spokenWords(a.transcript.words).length} words` : ", no transcript"}`,
    ),
  ];
  for (const t of project.tracks) {
    const items = t.items.map((i) => {
      const span = `${secs(i.start)}-${secs(itemEnd(i))}`;
      if (i.type === "media") return `clip ${i.id} [${span}] asset ${i.assetId}${i.speed !== 1 ? ` speed ${i.speed}` : ""}${i.transform.scale !== 1 ? ` zoom ${i.transform.scale}` : ""}`;
      if (i.type === "text") return `text ${i.id} [${span}] "${i.text.slice(0, 40)}"`;
      if (i.type === "caption") return null;
      return `shape ${i.id} [${span}]`;
    });
    const captions = t.kind === "caption" ? ` (${t.items.length} caption lines, style ${t.captionStyle?.preset ?? "clean"})` : "";
    lines.push(`Track ${t.name} (${t.kind})${captions}: ${items.filter(Boolean).join("; ") || (captions ? "" : "empty")}`);
  }
  return lines.join("\n");
}
