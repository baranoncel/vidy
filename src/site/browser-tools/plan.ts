/**
 * Maps a tool's options to a conversion plan: output format, codecs in order
 * of preference, transforms and bitrates. Pure, so every op's mapping is unit
 * tested; media.ts turns the plan into a Mediabunny Conversion.
 */

import type { AudioCodec, VideoCodec } from "mediabunny";
import { outputFilename } from "./format";
import { centerCrop, even, fitShortSide, type Rect } from "./geometry";
import { OPS, type AudioFormat, type CompressLevel, type OpId, type ResizePreset, type SourceInfo, type ToolOptions, type VideoContainer } from "./ops";

export type OutputFormat = VideoContainer | AudioFormat;

export interface VideoPlan {
  discard?: false;
  /** Codecs in order of preference. The source codec is kept when it is in the list and no transcode is needed. */
  codecs: VideoCodec[];
  width?: number;
  height?: number;
  fit?: "contain" | "cover" | "fill";
  crop?: Rect;
  rotate?: 0 | 90 | 180 | 270;
  flip?: boolean;
  bitrate?: number;
  forceTranscode?: boolean;
  /** false bakes rotation and flip into the pixels instead of writing a rotation flag. */
  allowTransformationMetadata?: boolean;
}

export interface AudioPlan {
  discard?: false;
  codecs: AudioCodec[];
  bitrate?: number;
  forceTranscode?: boolean;
}

export interface MediaPlan {
  format: OutputFormat;
  mime: string;
  filename: string;
  video: VideoPlan | { discard: true };
  audio: AudioPlan | { discard: true };
  trim?: { start: number; end: number };
  /** false re-encodes everything, which makes trims frame accurate. */
  copy?: false;
  /** Playback speed factor; sound changes pitch with the speed, like a tape. */
  speed?: number;
}

export const CONTAINER_CODECS: Record<VideoContainer, { video: VideoCodec[]; audio: AudioCodec[] }> = {
  mp4: { video: ["avc", "hevc"], audio: ["aac", "opus"] },
  mov: { video: ["avc", "hevc"], audio: ["aac"] },
  webm: { video: ["vp9", "vp8", "av1"], audio: ["opus", "vorbis"] },
};

const MIME: Record<OutputFormat, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
};

const AUDIO_CODEC: Record<AudioFormat, AudioCodec> = { mp3: "mp3", m4a: "aac", wav: "pcm-s16" };

export const RESIZE_PRESETS: Record<ResizePreset, { width: number; height: number; label: string; note: string }> = {
  vertical: { width: 1080, height: 1920, label: "9:16", note: "TikTok, Reels, Shorts" },
  landscape: { width: 1920, height: 1080, label: "16:9", note: "YouTube" },
  square: { width: 1080, height: 1080, label: "1:1", note: "Square feed" },
  portrait: { width: 1080, height: 1350, label: "4:5", note: "Instagram feed" },
};

/* Compression: target bits per pixel per frame, and audio bitrate, per level. */
const BITS_PER_PIXEL: Record<CompressLevel, number> = { small: 0.035, balanced: 0.06, quality: 0.1 };
const AUDIO_BITRATE: Record<CompressLevel, number> = { small: 64_000, balanced: 96_000, quality: 128_000 };
/** The new video bitrate is at most this share of the original, so the file always gets smaller. */
const MAX_SHARE_OF_SOURCE: Record<CompressLevel, number> = { small: 0.35, balanced: 0.55, quality: 0.75 };
const MIN_VIDEO_BITRATE = 120_000;
const ASSUMED_SOURCE_AUDIO_BITRATE = 128_000;
const DEFAULT_FPS = 30;
export const MP3_BITRATE = 192_000;

/** The source's own video and audio bitrates: measured when the probe could, otherwise estimated from file size. */
export function sourceBitrates(source: SourceInfo): { video: number; audio: number } {
  const audio = source.audio ? (source.audio.bitrate ?? ASSUMED_SOURCE_AUDIO_BITRATE) : 0;
  const total = source.duration > 0 ? (source.bytes * 8) / source.duration : Infinity;
  return { video: source.video?.bitrate ?? Math.max(MIN_VIDEO_BITRATE, total - audio), audio };
}

/**
 * Bitrates for the compressor. Video: from output size and frame rate, capped
 * at a share of the source's video bitrate, so it is always below the
 * original. Audio: the level's bitrate, or the source's own when that is
 * lower; copyAudio is true when AAC sound is already small enough to keep.
 */
export function compressionBitrates(
  source: SourceInfo,
  level: CompressLevel,
  out: { width: number; height: number },
): { video: number; audio: number; copyAudio: boolean } {
  const fps = Math.min(60, Math.max(15, source.video?.frameRate ?? DEFAULT_FPS));
  const byPixels = out.width * out.height * fps * BITS_PER_PIXEL[level];
  const src = sourceBitrates(source);
  const cap = src.video * MAX_SHARE_OF_SOURCE[level];
  const video = Math.round(Math.max(Math.min(byPixels, cap), Math.min(MIN_VIDEO_BITRATE, cap)));
  const small = src.audio <= AUDIO_BITRATE[level];
  return { video, audio: Math.round(Math.min(src.audio || AUDIO_BITRATE[level], AUDIO_BITRATE[level])), copyAudio: small && source.audio?.codec === "aac" };
}

/** Editing tools keep the input's container; formats we can only read become MP4. */
export function containerFor(source: SourceInfo): VideoContainer {
  return source.container ?? "mp4";
}

function keepAudio(container: VideoContainer, extra: Partial<AudioPlan> = {}): AudioPlan {
  return { codecs: CONTAINER_CODECS[container].audio, ...extra };
}

function videoIn(container: VideoContainer, extra: Partial<VideoPlan> = {}): VideoPlan {
  return { codecs: CONTAINER_CODECS[container].video, ...extra };
}

function videoPlan(op: OpId, o: ToolOptions, source: SourceInfo, container: VideoContainer): Pick<MediaPlan, "video" | "audio" | "trim" | "copy" | "speed"> {
  const frame = { width: source.video?.width ?? 0, height: source.video?.height ?? 0 };
  switch (op) {
    case "compress": {
      const size = fitShortSide(frame, o.shortSide);
      const rates = compressionBitrates(source, o.compress, size);
      const resized = size.width !== even(frame.width) || size.height !== even(frame.height);
      return {
        video: videoIn(container, { bitrate: rates.video, forceTranscode: true, ...(resized ? { width: size.width, height: size.height, fit: "fill" } : {}) }),
        audio: keepAudio(container, rates.copyAudio ? {} : { bitrate: rates.audio, forceTranscode: true }),
      };
    }
    case "mute":
      return { video: { codecs: [] }, audio: { discard: true } };
    case "trim":
      return { video: videoIn(container), audio: keepAudio(container), trim: { start: o.start, end: o.end ?? source.duration }, copy: false };
    case "crop": {
      const crop = centerCrop(frame, o.aspect);
      return { video: videoIn(container, { crop, forceTranscode: true }), audio: keepAudio(container) };
    }
    case "resize": {
      const p = RESIZE_PRESETS[o.resize];
      return { video: videoIn(container, { width: p.width, height: p.height, fit: o.fit, forceTranscode: true }), audio: keepAudio(container) };
    }
    case "rotate":
      return { video: videoIn(container, { rotate: o.rotation, allowTransformationMetadata: false, forceTranscode: true }), audio: keepAudio(container) };
    case "flip":
      // A vertical flip is a 180 degree turn mirrored back horizontally.
      return {
        video: videoIn(container, { flip: true, rotate: o.flip === "vertical" ? 180 : 0, allowTransformationMetadata: false, forceTranscode: true }),
        audio: keepAudio(container),
      };
    case "speed":
      return { video: videoIn(container, { forceTranscode: true }), audio: keepAudio(container, { forceTranscode: true }), speed: o.speed };
    default:
      return { video: videoIn(container), audio: keepAudio(container) };
  }
}

const AUDIO_OPS: OpId[] = ["extract-audio", "to-mp3", "audio-convert"];
const ENCODE_TO_CONTAINER: OpId[] = ["convert", "to-webm", "to-mp4", "compress"];

/** The conversion for a media-engine op. */
export function buildMediaPlan(op: OpId, o: ToolOptions, source: SourceInfo): MediaPlan {
  const spec = OPS[op];
  if (AUDIO_OPS.includes(op)) {
    const format = o.audioFormat;
    const codec = AUDIO_CODEC[format];
    return {
      format,
      mime: MIME[format],
      filename: outputFilename(source.name, spec.suffix, format),
      video: { discard: true },
      audio: { codecs: [codec], ...(format === "mp3" && source.audio?.codec !== "mp3" ? { bitrate: MP3_BITRATE } : {}) },
    };
  }
  const container = ENCODE_TO_CONTAINER.includes(op) ? (op === "compress" ? "mp4" : o.container) : containerFor(source);
  const parts = videoPlan(op, o, source, container);
  const audio = source.audio ? parts.audio : ({ discard: true } as const);
  const suffix = op === "speed" ? `${o.speed}x` : spec.suffix;
  return { format: container, mime: MIME[container], filename: outputFilename(source.name, suffix, container), ...parts, audio };
}

/** Image output for the frame grabber and the image converter. */
export const IMAGE_MIME = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;
export const IMAGE_QUALITY = 0.92;
