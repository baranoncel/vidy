/**
 * Edit a video with a prompt (restyle, change the scene, add or remove
 * things), best first. Prices are fal's list prices from each model page
 * (https://fal.ai/models/<slug>/llms.txt, "## Pricing", checked 2026-12-17);
 * the DB row for each slug is per_usd at 1.0, so an estimate's usd is the
 * whole fal price. Where the edited clip "follows the source length", it is
 * billed on the source length rounded up to whole seconds (see wholeSeconds).
 */
import type { ToolField, ToolModel, Values } from "../fal-tools";
import { b, prompt, rate, s } from "../field-helpers";
import { HAPPY_WAN, perSecond, resOf, resolutions } from "./video-shared";
import { MP4, MP4_MOV, sourceVideo, videoCheck, videoSeconds, wholeSeconds, type VideoLimits } from "./video-input";

/* Price tables (USD per second unless noted) ------------------------------ */

/**
 * Kling 4.0 video edit: "$0.094 per billable second at 720p, $0.141 at 1080p,
 * or $0.329 at 4K. Billable seconds equal the input plus output duration, with
 * a minimum of twice the output duration." HDR is never sent.
 */
export const KLING4_EDIT: Record<string, number> = { "720p": 0.094, "1080p": 0.141, "4k": 0.329 };
/** Kling 4.0 Flash video edit: "$0.063 per second at 720p, billed on the output duration plus the greater of the input video duration and the output duration." */
export const KLING_FLASH_EDIT_RATE = 0.063;
/** Kling O3 Pro video edit: "For every second of video you generated you will be charged $0.168." */
export const KLING_O3_EDIT_RATE = 0.168;
/** Wan 2.7 edit: "$0.1 for 720p and $0.15 for 1080p per second of output video." */
export const WAN27_EDIT: Record<string, number> = { "720p": 0.1, "1080p": 0.15 };
/** Grok Imagine edit: "$0.05 per second of 480p output video ($0.07 at 720p) plus $0.01 per second of input video." */
export const GROK_EDIT: Record<string, number> = { "480p": 0.05, "720p": 0.07 };
export const GROK_EDIT_INPUT_RATE = 0.01;
/** Grok Imagine edit truncates the input to 8 seconds, so the edit is at most 8 seconds long. */
export const GROK_EDIT_MAX_OUTPUT_SECONDS = 8;
/** FLUX 3 Edit Video [FAST]: "$0.03 per second of generated video (720p)." */
export const FLUX3_EDIT_RATE = 0.03;
/**
 * Luma Ray 3.2 video to video, per clip: 5 s costs $0.72 at 540p, $1.08 at
 * 720p, $2.16 at 1080p; 10 s costs $1.44, $2.16, $4.32 (SDR; HDR is never sent).
 */
export const LUMA_V2V: Record<string, Record<string, number>> = {
  "5s": { "540p": 0.72, "720p": 1.08, "1080p": 2.16 },
  "10s": { "540p": 1.44, "720p": 2.16, "1080p": 4.32 },
};
// Happy Wan edit: "Billing includes the edited output, source video ... all charged at the output resolution" (HAPPY_WAN, list price).

/* Limits from the schemas ------------------------------------------------- */

/** Kling 4.0 edit source: 3 to 30.05 s, 700 to 4553 px a side, aspect 0.4 to 2.5, 23.9 to 60.05 fps. Flash: up to 20.05 s. */
const KLING4_LIMITS: VideoLimits = { minSeconds: 3, maxSeconds: 30, minSide: 700, maxSide: 4553, minAspect: 0.4, maxAspect: 2.5, minFps: 23.9, maxFps: 60.05 };
export const KLING4_EDIT_LIMITS = KLING4_LIMITS;
export const KLING_FLASH_EDIT_LIMITS: VideoLimits = { ...KLING4_LIMITS, maxSeconds: 20 };
/** Kling O3 edit: ".mp4/.mov formats, 3-15s duration, 720-3840px resolution". */
export const KLING_O3_EDIT_LIMITS: VideoLimits = { minSeconds: 3, maxSeconds: 15, minSide: 720, maxSide: 3840, formats: MP4_MOV };
/** Happy Wan: "All clips together must total at most 45 seconds." */
export const HAPPY_WAN_EDIT_LIMITS: VideoLimits = { maxSeconds: 45 };
/** Wan 2.7 edit: MP4 or MOV, 2 to 10 s. */
export const WAN27_EDIT_LIMITS: VideoLimits = { minSeconds: 2, maxSeconds: 10, formats: MP4_MOV };
/** FLUX 3 edit: "MP4, under 50 MB and under 15 seconds." */
export const FLUX3_VIDEO_LIMITS: VideoLimits = { maxSeconds: 15, formats: MP4 };

/* Fields ------------------------------------------------------------------ */

const editPrompt = (maxLength = 2500): ToolField =>
  prompt({ label: "What to change", maxLength, rows: 3, placeholder: "Turn it into a snowy winter evening, keep everything else the same" });
const keepSound: ToolField = { kind: "toggle", name: "keep", label: "Keep the original sound", default: true };
const includeSound: ToolField = { kind: "toggle", name: "audio", label: "Include sound", default: true };
const keepsSound = (v: Values): boolean => b(v.keep, true);

/* Models ------------------------------------------------------------------ */

const kling4: ToolModel = {
  slug: "kling/v4/video-to-video/edit",
  label: "Kling 4.0 Edit",
  note: "Kuaishou's Kling 4.0 rewrites the scene and keeps the motion. 720p to 4K, 3 to 30 second clips.",
  fields: [sourceVideo(), editPrompt(), resolutions(["720p", "1080p", "4k"], "1080p", (v) => (v === "4k" ? "4K" : v)), keepSound],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), resolution: resOf(v, "1080p"), keep_audio: keepsSound(v) }),
  // The edit follows the source, so input + output is twice the source, which is also the stated minimum.
  estimate: (v, m) => ({ usd: 2 * wholeSeconds(m) * rate(KLING4_EDIT, resOf(v, "1080p")) }),
  check: videoCheck(KLING4_EDIT_LIMITS),
};

const klingO3: ToolModel = {
  slug: "fal-ai/kling-video/o3/pro/video-to-video/edit",
  label: "Kling O3 Edit",
  note: "Kling's instruction editor: swap outfits, objects or the setting. 3 to 15 second MP4 or MOV clips.",
  fields: [sourceVideo(), editPrompt(), keepSound],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), keep_audio: keepsSound(v) }),
  estimate: (_v, m) => ({ usd: wholeSeconds(m) * KLING_O3_EDIT_RATE }),
  check: videoCheck(KLING_O3_EDIT_LIMITS),
};

const happyWan: ToolModel = {
  slug: "alibaba/happy-wan/edit-video",
  label: "Happy Wan Edit",
  note: "Alibaba's newest Wan edits clips up to 45 seconds, with sound. 480p to 1080p.",
  fields: [sourceVideo(), editPrompt(), resolutions(["480p", "720p", "1080p"], "1080p"), includeSound],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), resolution: resOf(v, "1080p"), audio: b(v.audio, true) }),
  // Billed on the source and the edit, which follows the source length, both at the output resolution.
  estimate: (v, m) => ({ usd: perSecond(HAPPY_WAN, resOf(v, "1080p"), videoSeconds(m) + wholeSeconds(m)) }),
  check: videoCheck(HAPPY_WAN_EDIT_LIMITS),
};

const LUMA_STRENGTHS = [
  { value: "adhere_2", label: "Stay close to the source" },
  { value: "flex_2", label: "Balanced" },
  { value: "reimagine_2", label: "Reimagine" },
] as const;

const luma: ToolModel = {
  slug: "luma/agent/ray/v3.2/video-to-video",
  label: "Luma Ray 3.2",
  note: "Luma re-renders your clip in a new look and keeps its movement. 5 or 10 seconds out, 540p to 1080p.",
  fields: [
    sourceVideo(),
    editPrompt(),
    { kind: "select", name: "strength", label: "How much to change", options: LUMA_STRENGTHS, default: "flex_2" },
    { kind: "select", name: "duration", label: "Length", options: [{ value: "5s", label: "5 s" }, { value: "10s", label: "10 s" }], default: "5s" },
    resolutions(["540p", "720p", "1080p"], "720p"),
  ],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), edit_strength: s(v.strength, "flex_2"), duration: s(v.duration, "5s"), resolution: resOf(v, "720p") }),
  estimate: (v) => ({ usd: rate(LUMA_V2V[s(v.duration, "5s")] ?? LUMA_V2V["10s"], resOf(v, "720p")) }),
};

const wan27: ToolModel = {
  slug: "fal-ai/wan/v2.7/edit-video",
  label: "Wan 2.7 Edit",
  note: "Alibaba Wan 2.7 edits or restyles 2 to 10 second MP4 or MOV clips at 720p or 1080p.",
  fields: [sourceVideo(), editPrompt(), resolutions(["720p", "1080p"], "1080p"), keepSound],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), resolution: resOf(v, "1080p"), audio_setting: keepsSound(v) ? "origin" : "auto" }),
  // Output length matches the input (duration 0, the default).
  estimate: (v, m) => ({ usd: perSecond(WAN27_EDIT, resOf(v, "1080p"), Math.min(wholeSeconds(m), 10)) }),
  check: videoCheck(WAN27_EDIT_LIMITS),
};

const klingFlash: ToolModel = {
  slug: "kling/v4/flash/video-to-video",
  label: "Kling 4.0 Flash Edit",
  note: "Fast, low-cost Kling edit at 720p. 3 to 20 second clips.",
  fields: [sourceVideo(), editPrompt(), keepSound],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), resolution: "720p", keep_audio: keepsSound(v) }),
  // Output follows the source, so output + max(input, output) is twice the source.
  estimate: (_v, m) => ({ usd: 2 * wholeSeconds(m) * KLING_FLASH_EDIT_RATE }),
  check: videoCheck(KLING_FLASH_EDIT_LIMITS),
};

const grok: ToolModel = {
  slug: "xai/grok-imagine-video/edit-video",
  label: "Grok Imagine Edit",
  note: "xAI's low-cost editor. Edits the first 8 seconds at 480p or 720p.",
  fields: [sourceVideo(), editPrompt(4096), resolutions(["480p", "720p"], "720p")],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), resolution: resOf(v, "720p") }),
  // The whole measured input is billed at $0.01/s, an upper bound if fal bills only the first 8 s.
  estimate: (v, m) => ({
    usd: perSecond(GROK_EDIT, resOf(v, "720p"), Math.min(wholeSeconds(m), GROK_EDIT_MAX_OUTPUT_SECONDS)) + videoSeconds(m) * GROK_EDIT_INPUT_RATE,
  }),
};

const flux3: ToolModel = {
  slug: "blackforestlabs/flux-3/edit-video",
  label: "FLUX 3 Edit Fast",
  note: "Black Forest Labs, quick targeted edits at 720p. MP4 clips under 15 seconds.",
  fields: [sourceVideo(), editPrompt(4096)],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt) }),
  estimate: (_v, m) => ({ usd: wholeSeconds(m) * FLUX3_EDIT_RATE }),
  check: videoCheck(FLUX3_VIDEO_LIMITS),
};

export const VIDEO_EDIT_MODELS: ToolModel[] = [kling4, klingO3, happyWan, luma, wan27, klingFlash, grok, flux3];
