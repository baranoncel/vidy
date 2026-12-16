/**
 * The in-browser tools: which file each one takes, which options it shows and
 * what it produces. Pure data and validation, no DOM, so it runs in tests.
 */

import type { Aspect } from "./geometry";

export type OpId =
  | "convert"
  | "to-webm"
  | "to-mp4"
  | "compress"
  | "extract-audio"
  | "to-mp3"
  | "audio-convert"
  | "mute"
  | "to-gif"
  | "frame"
  | "image-convert"
  | "trim"
  | "crop"
  | "resize"
  | "rotate"
  | "flip"
  | "speed";

/** What the drop zone accepts. "media" is a video or an audio file. */
export type InputKind = "video" | "media" | "image";
/** Which runner does the work. */
export type Engine = "media" | "gif" | "frame" | "image";

export type VideoContainer = "mp4" | "webm" | "mov";
export type AudioFormat = "mp3" | "m4a" | "wav";
export type ImageFormat = "png" | "jpg" | "webp";
export type CompressLevel = "small" | "balanced" | "quality";
export type ResizePreset = "vertical" | "landscape" | "square" | "portrait";
export type Fit = "contain" | "cover";
export type Rotation = 90 | 180 | 270;
export type FlipAxis = "horizontal" | "vertical";
export type Speed = 0.5 | 0.75 | 1.5 | 2;
export type GifFps = 10 | 20;
export type GifWidth = 320 | 480 | 640;
export type ShortSide = 0 | 1080 | 720 | 480;

export type Control =
  | "container"
  | "audioFormat"
  | "imageFormat"
  | "compress"
  | "shortSide"
  | "trim"
  | "aspect"
  | "resize"
  | "fit"
  | "rotation"
  | "flip"
  | "speed"
  | "gif"
  | "frameTime";

export interface ToolOptions {
  container: VideoContainer;
  audioFormat: AudioFormat;
  imageFormat: ImageFormat;
  compress: CompressLevel;
  shortSide: ShortSide;
  start: number;
  /** null means the end of the file. */
  end: number | null;
  aspect: Aspect;
  resize: ResizePreset;
  fit: Fit;
  rotation: Rotation;
  flip: FlipAxis;
  speed: Speed;
  gifFps: GifFps;
  gifWidth: GifWidth;
  gifStart: number;
  gifLength: number;
  frameTime: number;
}

export const DEFAULT_OPTIONS: ToolOptions = {
  container: "mp4",
  audioFormat: "mp3",
  imageFormat: "png",
  compress: "balanced",
  shortSide: 0,
  start: 0,
  end: null,
  aspect: "9:16",
  resize: "vertical",
  fit: "contain",
  rotation: 90,
  flip: "horizontal",
  speed: 2,
  gifFps: 10,
  gifWidth: 480,
  gifStart: 0,
  gifLength: 5,
  frameTime: 0,
};

export interface OpSpec {
  id: OpId;
  input: InputKind;
  engine: Engine;
  controls: Control[];
  defaults?: Partial<ToolOptions>;
  /** Added to the output file name, e.g. "clip-trimmed.mp4". Empty keeps the name. */
  suffix: string;
  /** Label of the run button. */
  action: string;
}

export const OPS: Record<OpId, OpSpec> = {
  convert: { id: "convert", input: "video", engine: "media", controls: ["container"], suffix: "", action: "Convert video" },
  "to-webm": { id: "to-webm", input: "video", engine: "media", controls: [], defaults: { container: "webm" }, suffix: "", action: "Convert to WebM" },
  "to-mp4": { id: "to-mp4", input: "video", engine: "media", controls: [], defaults: { container: "mp4" }, suffix: "", action: "Convert to MP4" },
  compress: { id: "compress", input: "video", engine: "media", controls: ["compress", "shortSide"], suffix: "compressed", action: "Compress video" },
  "extract-audio": { id: "extract-audio", input: "video", engine: "media", controls: ["audioFormat"], defaults: { audioFormat: "m4a" }, suffix: "audio", action: "Extract audio" },
  "to-mp3": { id: "to-mp3", input: "video", engine: "media", controls: [], defaults: { audioFormat: "mp3" }, suffix: "", action: "Convert to MP3" },
  "audio-convert": { id: "audio-convert", input: "media", engine: "media", controls: ["audioFormat"], suffix: "", action: "Convert audio" },
  mute: { id: "mute", input: "video", engine: "media", controls: [], suffix: "muted", action: "Remove audio" },
  "to-gif": { id: "to-gif", input: "video", engine: "gif", controls: ["gif"], suffix: "", action: "Make GIF" },
  frame: { id: "frame", input: "video", engine: "frame", controls: ["frameTime", "imageFormat"], suffix: "frame", action: "Save frame" },
  "image-convert": { id: "image-convert", input: "image", engine: "image", controls: ["imageFormat"], defaults: { imageFormat: "jpg" }, suffix: "", action: "Convert image" },
  trim: { id: "trim", input: "video", engine: "media", controls: ["trim"], suffix: "trimmed", action: "Trim video" },
  crop: { id: "crop", input: "video", engine: "media", controls: ["aspect"], suffix: "cropped", action: "Crop video" },
  resize: { id: "resize", input: "video", engine: "media", controls: ["resize", "fit"], suffix: "resized", action: "Resize video" },
  rotate: { id: "rotate", input: "video", engine: "media", controls: ["rotation"], suffix: "rotated", action: "Rotate video" },
  flip: { id: "flip", input: "video", engine: "media", controls: ["flip"], suffix: "flipped", action: "Flip video" },
  speed: { id: "speed", input: "video", engine: "media", controls: ["speed"], suffix: "", action: "Change speed" },
};

export function isOpId(value: string): value is OpId {
  return Object.prototype.hasOwnProperty.call(OPS, value);
}

export function initialOptions(op: OpId): ToolOptions {
  return { ...DEFAULT_OPTIONS, ...OPS[op].defaults };
}

export const MAX_GIF_SECONDS = 15;
export const MIN_CLIP_SECONDS = 0.2;
const DEFAULT_GIF_SECONDS = 5;
/** Larger files are refused up front: the result is built in the tab's memory. */
export const MAX_INPUT_BYTES = 2 * 1024 ** 3;
export const MAX_IMAGE_BYTES = 100 * 1024 ** 2;

export function maxBytesFor(op: OpId): number {
  return OPS[op].input === "image" ? MAX_IMAGE_BYTES : MAX_INPUT_BYTES;
}

/** What the probe found in the file the user picked. */
export interface SourceInfo {
  name: string;
  bytes: number;
  /** Container family of the input, null for formats we only read (MKV, MP3, WAV...). */
  container: VideoContainer | null;
  duration: number;
  video: { width: number; height: number; codec: string | null; frameRate: number | null; bitrate?: number | null } | null;
  audio: { codec: string | null; sampleRate: number; channels: number; bitrate?: number | null } | null;
}

/** Options reset for a newly picked file: time ranges are fitted to its duration. */
export function optionsFor(op: OpId, source: SourceInfo, previous: ToolOptions = initialOptions(op)): ToolOptions {
  return {
    ...previous,
    start: 0,
    end: null,
    gifStart: 0,
    gifLength: Math.max(MIN_CLIP_SECONDS, Math.min(DEFAULT_GIF_SECONDS, MAX_GIF_SECONDS, Math.floor(source.duration * 10) / 10)),
    frameTime: 0,
  };
}

/** Why the options cannot run on this file, or null when they can. */
export function validate(op: OpId, o: ToolOptions, source: SourceInfo): string | null {
  const spec = OPS[op];
  if (spec.input === "video" && !source.video) return "This file has no video track. Choose a video file.";
  if (spec.input === "media" && !source.audio) return "This file has no sound to convert.";
  if ((op === "extract-audio" || op === "to-mp3") && !source.audio) return "This video has no sound, so there is no audio to extract.";
  if (op === "mute" && !source.audio) return "This video already has no sound.";
  const d = source.duration;
  if (op === "trim") {
    const end = o.end ?? d;
    if (o.start < 0 || o.start >= d) return "The start time must be inside the video.";
    if (end > d + 0.05) return `The end time is after the end of the video (${d.toFixed(1)} s).`;
    if (end - o.start < MIN_CLIP_SECONDS) return "The end time must be after the start time.";
  }
  if (op === "to-gif") {
    if (o.gifStart < 0 || o.gifStart >= d) return "The GIF must start inside the video.";
    if (o.gifLength < MIN_CLIP_SECONDS || o.gifLength > MAX_GIF_SECONDS) return `A GIF can be up to ${MAX_GIF_SECONDS} seconds long.`;
  }
  if (op === "frame" && (o.frameTime < 0 || o.frameTime > d)) return "The time must be inside the video.";
  return null;
}
