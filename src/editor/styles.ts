/**
 * Social video styles: fixed recipes of editor tools. Clicking one applies it
 * in the browser at no cost; the AI editor knows them too and applies one in a
 * single step instead of planning every edit, which keeps a turn cheap.
 */
import type { Project } from "@/editor/model";
import { projectDurationMs } from "@/editor/model";
import { applyCaptions, captionStyleFor, runEditorTool, type ToolResult } from "@/lib/editor/agent-tools";
import { isFiller, spokenWords } from "@/lib/editor/transcript";

/** Openers that make a weak hook: dropped from the front of the first sentence. */
/** Long enough to read in the 2.8 s it is on screen, short enough for two lines. */
const HOOK_MAX_WORDS = 5;

const WEAK_OPENERS = new Set(["so", "well", "okay", "ok", "like", "yeah", "right", "and", "but"]);

export interface EditorStyle {
  id: string;
  name: string;
  /** Where it is made for, shown on the card. */
  platform: string;
  description: string;
  aspect: "9:16" | "1:1" | "4:5" | "16:9";
  captions: { preset: "clean" | "bold-pop" | "karaoke" | "boxed"; position: "bottom" | "middle" | "top"; highlight: string };
  /** A hook title over the first seconds. */
  hook: boolean;
  /** Punch-in zooms through the video. */
  zooms: boolean;
  look: "none" | "warm" | "cool" | "vivid" | "cinematic" | "bw";
  /** Remove ums and long pauses first. */
  tighten: boolean;
  fade: boolean;
}

export const EDITOR_STYLES: EditorStyle[] = [
  {
    id: "bold-reel",
    name: "Bold Reel",
    platform: "TikTok, Reels, Shorts",
    description: "Vertical, tight cuts, big popping captions in the middle, a hook on top and punch-in zooms.",
    aspect: "9:16",
    captions: { preset: "bold-pop", position: "middle", highlight: "#DFFF1A" },
    hook: true,
    zooms: true,
    look: "vivid",
    tighten: true,
    fade: false,
  },
  {
    id: "karaoke-short",
    name: "Karaoke Short",
    platform: "TikTok, Shorts",
    description: "Vertical with captions that light up each word as it is spoken, low in the frame.",
    aspect: "9:16",
    captions: { preset: "karaoke", position: "bottom", highlight: "#FFD60A" },
    hook: true,
    zooms: false,
    look: "none",
    tighten: true,
    fade: false,
  },
  {
    id: "boxed-feed",
    name: "Boxed Feed",
    platform: "Instagram and LinkedIn feed",
    description: "4:5 for the feed, captions on a dark box that reads without sound, a calm warm look.",
    aspect: "4:5",
    captions: { preset: "boxed", position: "bottom", highlight: "#ffffff" },
    hook: true,
    zooms: false,
    look: "warm",
    tighten: true,
    fade: true,
  },
  {
    id: "podcast-square",
    name: "Podcast Clip",
    platform: "Podcasts, X, LinkedIn",
    description: "Square with clean captions and subtle zooms, fillers and pauses removed.",
    aspect: "1:1",
    captions: { preset: "clean", position: "bottom", highlight: "#DFFF1A" },
    hook: false,
    zooms: true,
    look: "none",
    tighten: true,
    fade: true,
  },
  {
    id: "cinematic-story",
    name: "Cinematic Story",
    platform: "Reels, Stories",
    description: "Vertical with a cinematic grade, quiet clean captions and a fade in and out.",
    aspect: "9:16",
    captions: { preset: "clean", position: "bottom", highlight: "#ffffff" },
    hook: false,
    zooms: false,
    look: "cinematic",
    tighten: false,
    fade: true,
  },
  {
    id: "youtube-talk",
    name: "YouTube Talk",
    platform: "YouTube",
    description: "Widescreen, ums and pauses cut, clean captions at the bottom and a few zooms.",
    aspect: "16:9",
    captions: { preset: "clean", position: "bottom", highlight: "#DFFF1A" },
    hook: false,
    zooms: true,
    look: "none",
    tighten: true,
    fade: false,
  },
];

export const getEditorStyle = (id: string) => EDITOR_STYLES.find((s) => s.id === id);

export interface StyleMedia {
  poster: string;
  video: string;
  width: number;
  height: number;
}

/** Preview size by shape: the short side is 540 px. */
const PREVIEW_SIZE: Record<string, { width: number; height: number }> = {
  "9:16": { width: 540, height: 960 },
  "4:5": { width: 540, height: 675 },
  "1:1": { width: 540, height: 540 },
  "16:9": { width: 960, height: 540 },
};

/**
 * A still and a 6 s silent loop of the style, exported by this editor from the
 * same talking clip (site/editor-demo/before.mp4) on 2026-12-17.
 */
export function styleMedia(style: EditorStyle): StyleMedia {
  const base = `https://cdn.vidy.ai/site/editor-styles/${style.id}`;
  return { poster: `${base}.jpg`, video: `${base}.mp4`, ...(PREVIEW_SIZE[style.aspect] ?? PREVIEW_SIZE["9:16"]) };
}

/** The opening words of the speech, used as the hook when no hook text is given. */
export function defaultHook(project: Project): string | null {
  const asset = Object.values(project.assets).find((a) => a.transcript && spokenWords(a.transcript.words).length);
  if (!asset?.transcript) return null;
  const words = spokenWords(asset.transcript.words)
    .filter((w) => !isFiller(w))
    .map((w) => w.text.trim());
  while (words.length && WEAK_OPENERS.has(words[0].toLowerCase().replace(/[^a-z]/g, ""))) words.shift();
  if (words.length) words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
  const sentence: string[] = [];
  for (const w of words) {
    sentence.push(w);
    if (/[.!?]$/.test(w) || sentence.length >= HOOK_MAX_WORDS) break;
  }
  const text = sentence.join(" ").replace(/[.,;:]$/, "");
  return text.length >= 3 ? text : null;
}

/** Zoom windows every few seconds, kept clear of the start and end. */
function zoomRanges(durationMs: number): { startMs: number; endMs: number; scale: number }[] {
  const ranges = [];
  for (let start = 3000; start + 1800 < durationMs - 800; start += 6500) ranges.push({ startMs: start, endMs: start + 1800, scale: 1.15 });
  return ranges;
}

/**
 * Applies a style in order: tighten, shape, captions, hook, zooms, look, fade.
 * A step that does not apply (no speech to tighten, nothing to zoom) is
 * skipped, so a style never fails half-way. Returns the summaries of the
 * steps that ran.
 */
export function applyEditorStyle(project: Project, style: EditorStyle, hookText?: string | null): { project: Project; steps: string[] } {
  const hasMedia = project.tracks.some((t) => t.items.some((i) => i.type === "media"));
  if (!hasMedia) return { project, steps: [] };
  let next = project;
  const steps: string[] = [];
  const step = (fn: (p: Project) => ToolResult) => {
    try {
      const r = fn(next);
      next = r.project;
      steps.push(r.summary);
    } catch {
      // This step does not apply to this project; the rest of the style still does.
    }
  };
  const transcribed = Object.values(next.assets).some((a) => a.transcript?.words.length);
  // Every style drops ums; only the fast-paced ones also close the pauses.
  if (transcribed) step((p) => runEditorTool(p, "remove_filler_words", {}));
  if (style.tighten && transcribed) step((p) => runEditorTool(p, "remove_silences", { minGapMs: 700, keepMs: 150 }));
  step((p) => runEditorTool(p, "set_aspect_ratio", { aspect: style.aspect, fit: "cover" }));
  if (transcribed) step((p) => applyCaptions(p, { ...captionStyleFor(p, style.captions.preset, style.captions.position), highlightColor: style.captions.highlight }));
  const hook = hookText ?? (style.hook ? defaultHook(next) : null);
  if (style.hook && hook) {
    step((p) =>
      runEditorTool(p, "add_text", { text: hook, startMs: 0, durationMs: 2800, position: "top", size: "medium", color: "#ffffff", backgroundColor: null, animation: "pop" }),
    );
  }
  if (style.zooms) {
    const ranges = zoomRanges(projectDurationMs(next));
    if (ranges.length) step((p) => runEditorTool(p, "zoom_segments", { ranges }));
  }
  if (style.look !== "none") step((p) => runEditorTool(p, "color_grade", { look: style.look }));
  if (style.fade) step((p) => runEditorTool(p, "fade", { inMs: 400, outMs: 600 }));
  return { project: next, steps };
}
