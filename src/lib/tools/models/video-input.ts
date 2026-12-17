/**
 * Shared pieces of the models that take a video in (edit, extend, motion
 * transfer, swap, sound effects, dubbing): the source field, the billed
 * length of the source, and input limits from each endpoint's schema.
 */
import type { MediaFrame, Measured, ToolField, Values } from "../fal-tools";
import { media, seconds } from "../field-helpers";

export const sourceVideo = (label = "Video", hint?: string): ToolField => media("video", label, ["video"], hint ? { hint } : {});

/** Measured length of the source video in seconds. */
export const videoSeconds = (m: Measured, field = "video"): number => seconds(m, field);

/**
 * Length of a clip that "follows the source length", in whole seconds,
 * rounded up. These models make whole-second clips, so the result is at most
 * this long, and pricing on it never undercharges.
 */
export const wholeSeconds = (m: Measured, field = "video"): number => Math.max(1, Math.ceil(seconds(m, field) - 1e-6));

/** Started minutes, for prices quoted per minute and rounded up. */
export const startedMinutes = (m: Measured, field = "video"): number => Math.max(1, Math.ceil(seconds(m, field) / 60 - 1e-9));

/** fal measures media its own way; allow this much over a stated maximum length. */
const LENGTH_TOLERANCE_SECONDS = 0.05;

export interface VideoLimits {
  minSeconds?: number;
  maxSeconds?: number;
  /** Shortest and longest side in pixels. */
  minSide?: number;
  maxSide?: number;
  /** Bounds on the longer and shorter side separately, for limits like "up to 2048 x 1440". */
  maxLongSide?: number;
  maxShortSide?: number;
  minPixels?: number;
  maxPixels?: number;
  /** Width divided by height. */
  minAspect?: number;
  maxAspect?: number;
  minFps?: number;
  maxFps?: number;
  /** File types the endpoint reads, by URL extension, and how to name them to the user. */
  formats?: { pattern: RegExp; label: string };
}

const fmt = (x: number): string => String(Number(x.toFixed(2)));

function frameError(f: MediaFrame, l: VideoLimits): string | null {
  const short = Math.min(f.width, f.height);
  const long = Math.max(f.width, f.height);
  const aspect = f.width / f.height;
  if (l.minSide !== undefined && short < l.minSide) return `The video must be at least ${l.minSide} pixels on each side.`;
  if (l.maxSide !== undefined && long > l.maxSide) return `The video can be up to ${l.maxSide} pixels on each side.`;
  if (l.maxLongSide !== undefined && long > l.maxLongSide) return `The video can be up to ${l.maxLongSide} pixels on its longer side.`;
  if (l.maxShortSide !== undefined && short > l.maxShortSide) return `The video can be up to ${l.maxShortSide} pixels on its shorter side.`;
  if (l.minPixels !== undefined && f.width * f.height < l.minPixels) return "The video's resolution is too low for this model.";
  if (l.maxPixels !== undefined && f.width * f.height > l.maxPixels) return "The video's resolution is too high for this model. Try 1080p or lower.";
  if ((l.minAspect !== undefined && aspect < l.minAspect) || (l.maxAspect !== undefined && aspect > l.maxAspect)) return "This video is too tall or too wide for this model.";
  if (f.fps !== null && l.minFps !== undefined && f.fps < l.minFps) return `The video needs at least ${fmt(l.minFps)} frames per second.`;
  if (f.fps !== null && l.maxFps !== undefined && f.fps > l.maxFps) return `The video can be up to ${fmt(l.maxFps)} frames per second.`;
  return null;
}

/** Error for one video field against an endpoint's documented limits, or null. Unmeasured values are not checked. */
export function videoLimitError(v: Values, m: Measured, l: VideoLimits, field = "video"): string | null {
  const url = typeof v[field] === "string" ? (v[field] as string) : "";
  if (url && l.formats && !l.formats.pattern.test(url)) return `This model reads ${l.formats.label} files. Convert the video first.`;
  const s = seconds(m, field);
  if (s > 0 && l.minSeconds !== undefined && s < l.minSeconds) return `The video must be at least ${fmt(l.minSeconds)} seconds long.`;
  if (s > 0 && l.maxSeconds !== undefined && s > l.maxSeconds + LENGTH_TOLERANCE_SECONDS) return `The video can be up to ${fmt(l.maxSeconds)} seconds long.`;
  const f = m.mediaFrames?.[field];
  return f ? frameError(f, l) : null;
}

export const videoCheck =
  (l: VideoLimits, field = "video") =>
  (v: Values, m: Measured): Record<string, string> => {
    const error = videoLimitError(v, m, l, field);
    return error ? { [field]: error } : {};
  };

export const MP4 = { pattern: /\.mp4$/i, label: "MP4" };
export const MP4_MOV = { pattern: /\.(mp4|mov)$/i, label: "MP4 or MOV" };
