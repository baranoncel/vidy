/**
 * Continue a clip with new footage, best first. Prices are fal's list prices
 * from each model page (https://fal.ai/models/<slug>/llms.txt, "## Pricing",
 * checked 2026-12-17); the DB row for each slug is per_usd at 1.0.
 */
import type { MediaFrame, Measured, ToolField, ToolModel, Values } from "../fal-tools";
import { prompt, s, select } from "../field-helpers";
import { HAPPY_WAN, audioRate, fluxResolutionLabel, minimaxResolutionLabel, perSecond, resOf, resolutions, soundOn, soundToggle } from "./video-shared";
import { FLUX3_VIDEO_LIMITS } from "./video-edit";
import { sourceVideo, videoCheck, videoLimitError, videoSeconds, type VideoLimits } from "./video-input";

/* Price tables (USD per second of new footage unless noted) ----------------- */

/** FLUX 3 extend: "$0.41 per second of generated video at 720p, and $0.53 per second at 1080p." 1440p and 4K have no published price and are not offered. */
export const FLUX3_EXTEND: Record<string, number> = { "720p": 0.41, "1080p": 0.53 };
/**
 * PixVerse V6 extend, per second generated, [without audio, with audio]:
 * 360p $0.025 / $0.035, 540p $0.035 / $0.045, 720p $0.045 / $0.060, 1080p $0.090 / $0.115.
 */
export const PIXVERSE6_EXTEND: Record<string, readonly [number, number]> = {
  "360p": [0.025, 0.035],
  "540p": [0.035, 0.045],
  "720p": [0.045, 0.06],
  "1080p": [0.09, 0.115],
};
/**
 * MiniMax H3-Max Turbo extend: $0.025/s at 480p, $0.04/s at 768p, $0.08/s at
 * 1080p, $0.16/s at 2K. "Billing applies to the requested continuation
 * duration, not the original video."
 */
export const H3_MAX_TURBO_EXTEND: Record<string, number> = { "480P": 0.025, "768P": 0.04, "1080P": 0.08, "2K": 0.16 };
// Happy Wan extend: "Billing includes the new segment, source video ... all charged at the output resolution" (HAPPY_WAN, list price).
/**
 * LTX-2.3 Quality extend: "$0.0024075 per megapixel of the generated
 * extension, using width x height x requested frames / 1,000,000 and rounding
 * the total up to a whole megapixel. The requested frame count includes the
 * context overlap; the source video itself is not billed."
 */
export const LTX23_USD_PER_MEGAPIXEL = 0.0024075;

/* LTX-2.3 sizing ---------------------------------------------------------- */

const LTX_FPS = 24;
/** Source frames the extension overlaps; 8k+1 on LTX's temporal grid. */
const LTX_CONTEXT_FRAMES = 25;
/** 720p-class output, which LTX keeps stable for about 11 s at 24 fps. Sizes are 32 px aligned. */
const LTX_MAX_LONG = 1280;
const LTX_MAX_SHORT = 704;
const LTX_ALIGN = 32;

const align = (x: number): number => Math.max(LTX_ALIGN, Math.round(x / LTX_ALIGN) * LTX_ALIGN);

/** Output size: the source's shape scaled into 1280 x 704, 32 px aligned. Unknown sources price at the largest size. */
export function ltxSize(frame: MediaFrame | undefined): { width: number; height: number } {
  if (!frame) return { width: LTX_MAX_LONG, height: LTX_MAX_SHORT };
  const landscape = frame.width >= frame.height;
  const long = landscape ? frame.width : frame.height;
  const short = landscape ? frame.height : frame.width;
  const scale = Math.min(LTX_MAX_LONG / long, LTX_MAX_SHORT / short);
  const [l, sh] = [Math.min(LTX_MAX_LONG, align(long * scale)), Math.min(LTX_MAX_SHORT, align(short * scale))];
  return landscape ? { width: l, height: sh } : { width: sh, height: l };
}

/** Frames requested for `newSeconds` of new footage, including the overlap. Whole seconds at 24 fps stay on the 8k+1 grid. */
export const ltxFrames = (newSeconds: number): number => LTX_CONTEXT_FRAMES + newSeconds * LTX_FPS;

/** fal's formula: width x height x requested frames, in whole megapixels rounded up. */
export const ltxMegapixelUsd = (width: number, height: number, frames: number): number => Math.ceil((width * height * frames) / 1_000_000) * LTX23_USD_PER_MEGAPIXEL;

export function ltxUsd(frame: MediaFrame | undefined, newSeconds: number): number {
  const { width, height } = ltxSize(frame);
  return ltxMegapixelUsd(width, height, ltxFrames(newSeconds));
}

/* Fields ------------------------------------------------------------------ */

const nextPrompt = (maxLength = 2500): ToolField =>
  prompt({ label: "What happens next", maxLength, rows: 3, placeholder: "The camera keeps following her as she walks into the crowded market" });
const length = (values: readonly string[], def: string): ToolField => select("duration", "Add", values, def, (v) => `${v} s`);
const addSeconds = (v: Values, d: string): number => Number(s(v.duration, d));

/* Models ------------------------------------------------------------------ */

const flux3: ToolModel = {
  slug: "blackforestlabs/flux-3/extend-video",
  label: "FLUX 3",
  note: "Black Forest Labs' frontier model continues your shot, with sound. 720p or 1080p, MP4 clips under 15 seconds.",
  fields: [sourceVideo(), nextPrompt(), length(["5", "8", "10", "15", "20"], "5"), resolutions(["720p", "1080p"], "720p", fluxResolutionLabel), soundToggle],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), duration: addSeconds(v, "5"), resolution: resOf(v, "720p"), generate_audio: soundOn(v) }),
  estimate: (v) => ({ usd: perSecond(FLUX3_EXTEND, resOf(v, "720p"), addSeconds(v, "5")) }),
  check: videoCheck(FLUX3_VIDEO_LIMITS),
};

const happyWan: ToolModel = {
  slug: "alibaba/happy-wan/extend-video",
  label: "Happy Wan",
  note: "Alibaba's newest Wan, with sound. Returns the new part only, 2 to 45 seconds, 480p to 1080p.",
  fields: [sourceVideo(), nextPrompt(), length(["2", "5", "10", "15", "30", "45"], "5"), resolutions(["480p", "720p", "1080p"], "1080p"), soundToggle],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), duration: addSeconds(v, "5"), resolution: resOf(v, "1080p"), audio: soundOn(v) }),
  // The source clip is billed too, at the output resolution.
  estimate: (v, m) => ({ usd: perSecond(HAPPY_WAN, resOf(v, "1080p"), addSeconds(v, "5") + videoSeconds(m)) }),
  check: videoCheck({ maxSeconds: 45 }),
};

/** PixVerse limits its prompt to 2048 UTF-8 bytes, not characters. */
const PIXVERSE_PROMPT_MAX_BYTES = 2048;

const pixverse6: ToolModel = {
  slug: "fal-ai/pixverse/v6/extend",
  label: "PixVerse V6",
  note: "Low-cost continuation with optional sound. 360p to 1080p, up to 15 seconds more.",
  fields: [sourceVideo(), nextPrompt(PIXVERSE_PROMPT_MAX_BYTES), length(["3", "5", "8", "10", "15"], "5"), resolutions(["360p", "540p", "720p", "1080p"], "720p"), soundToggle],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), duration: addSeconds(v, "5"), resolution: resOf(v, "720p"), generate_audio_switch: soundOn(v) }),
  estimate: (v) => ({ usd: addSeconds(v, "5") * audioRate(PIXVERSE6_EXTEND, resOf(v, "720p"), soundOn(v)) }),
  check: (v): Record<string, string> => (new TextEncoder().encode(s(v.prompt)).length > PIXVERSE_PROMPT_MAX_BYTES ? { prompt: "This prompt is too long for PixVerse. Shorten it." } : {}),
};

/** H3-Max Turbo: "1.625 s to 60 s long, up to 50 MB, aspect ratio between 0.4 and 2.5." */
const H3_EXTEND_LIMITS: VideoLimits = { minSeconds: 1.625, maxSeconds: 60, minAspect: 0.4, maxAspect: 2.5 };

const h3MaxTurbo: ToolModel = {
  slug: "minimax/h3-max-turbo/extend-video",
  label: "MiniMax H3-Max Turbo",
  note: "Returns your clip with the new footage joined on, with sound. 480p to 2K, up to 15 seconds more.",
  fields: [sourceVideo(), nextPrompt(), length(["2", "3", "5", "8", "10", "15"], "5"), resolutions(["480P", "768P", "1080P", "2K"], "768P", minimaxResolutionLabel)],
  build: (v) => ({ video_url: s(v.video), prompt: s(v.prompt), duration: addSeconds(v, "5"), resolution: resOf(v, "768P"), output: "extended" }),
  estimate: (v) => ({ usd: perSecond(H3_MAX_TURBO_EXTEND, resOf(v, "768P"), addSeconds(v, "5")) }),
  check: videoCheck(H3_EXTEND_LIMITS),
};

const ltxCheck = (v: Values, m: Measured): Record<string, string> => {
  const error = videoLimitError(v, m, { minSeconds: 1.1 });
  if (error) return { video: error };
  // The output size, and so the price, comes from the source's size.
  return videoSeconds(m) > 0 && !m.mediaFrames?.video ? { video: "We could not read the size of this video. Try an MP4 file." } : {};
};

const ltx23: ToolModel = {
  slug: "fal-ai/ltx-2.3-quality/extend-video",
  label: "LTX-2.3 Quality",
  note: "Lightricks' open model joins new footage and sound onto your clip at 720p. Up to 8 seconds more.",
  fields: [sourceVideo(), nextPrompt(), length(["3", "5", "8"], "5"), soundToggle],
  build: (v, m) => ({
    video_url: s(v.video),
    prompt: s(v.prompt),
    num_frames: ltxFrames(addSeconds(v, "5")),
    num_context_frames: LTX_CONTEXT_FRAMES,
    frames_per_second: LTX_FPS,
    match_input_fps: false,
    resolution: ltxSize(m.mediaFrames?.video),
    generate_audio: soundOn(v),
  }),
  estimate: (v, m) => ({ usd: ltxUsd(m.mediaFrames?.video, addSeconds(v, "5")) }),
  check: ltxCheck,
};

export const EXTEND_VIDEO_MODELS: ToolModel[] = [flux3, happyWan, pixverse6, h3MaxTurbo, ltx23];
