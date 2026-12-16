/** User-facing error messages for the in-browser tools. Pure, no DOM. */

/** An error whose message is written for the person using the tool. */
export class ToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolError";
  }
}

export class ToolCanceledError extends Error {
  constructor() {
    super("Canceled.");
    this.name = "ToolCanceledError";
  }
}

export const BROWSER_SUPPORT =
  "Use a current version of Chrome, Edge, Firefox or Safari on a computer. Chrome and Edge support the most formats.";

export const NO_WEBCODECS = `This browser cannot process video on the device. ${BROWSER_SUPPORT}`;

export const UNSUPPORTED_FILE =
  "This file type is not supported. Use an MP4, MOV, WebM or MKV video, or an MP3, WAV, M4A, OGG or FLAC audio file.";

const CODEC_NAMES: Record<string, string> = {
  avc: "H.264",
  hevc: "H.265 (HEVC)",
  vp8: "VP8",
  vp9: "VP9",
  av1: "AV1",
  prores: "ProRes",
  aac: "AAC",
  opus: "Opus",
  mp3: "MP3",
  vorbis: "Vorbis",
  flac: "FLAC",
  ac3: "Dolby Digital (AC-3)",
  eac3: "Dolby Digital Plus (E-AC-3)",
  "pcm-s16": "WAV (PCM)",
};

export function codecName(codec: string | null | undefined): string {
  if (!codec) return "an unknown codec";
  return CODEC_NAMES[codec] ?? codec.toUpperCase();
}

export type DiscardReason =
  | "discarded_by_user"
  | "max_track_count_reached"
  | "max_track_count_of_type_reached"
  | "unknown_source_codec"
  | "undecodable_source_codec"
  | "no_encodable_target_codec"
  | "cannot_copy"
  | string;

/** Why a track could not be converted, in plain words. */
export function discardMessage(kind: "video" | "audio", reason: DiscardReason, sourceCodec: string | null, targetCodec: string | null): string {
  const what = kind === "video" ? "video" : "sound";
  switch (reason) {
    case "unknown_source_codec":
      return `The ${what} in this file uses a codec this tool cannot read.`;
    case "undecodable_source_codec":
      return `This browser cannot decode the ${what} in this file (${codecName(sourceCodec)}). ${BROWSER_SUPPORT}`;
    case "no_encodable_target_codec":
      return `This browser cannot encode ${codecName(targetCodec)} ${what}. ${BROWSER_SUPPORT}`;
    default:
      return `The ${what} in this file could not be converted.`;
  }
}

/** Turns anything thrown during a run into a message for the person. */
export function explainError(error: unknown): string {
  if (error instanceof ToolError) return error.message;
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  if (name === "UnsupportedInputFormatError" || /unsupported (input )?format|could not (detect|determine) (the )?format/i.test(message)) return UNSUPPORTED_FILE;
  if (error instanceof RangeError || /allocation failed|out of memory|array buffer/i.test(message)) {
    return "The file is too large to process in this browser tab. Try a shorter clip, close other tabs, or use Chrome or Edge on a computer.";
  }
  if (/VideoEncoder|VideoDecoder|AudioEncoder|AudioDecoder|codec/i.test(message)) {
    return `This browser could not process this file's video or sound. ${BROWSER_SUPPORT}`;
  }
  return "Something went wrong while processing the file. Try again, or try another file.";
}

export type WebCodecsApi = "VideoDecoder" | "VideoEncoder" | "AudioDecoder";

/** True when any of the WebCodecs classes a tool needs is missing from scope (window in the browser). */
export function missingWebCodecs(scope: object, needs: readonly WebCodecsApi[]): boolean {
  return needs.some((api) => typeof (scope as Record<string, unknown>)[api] !== "function");
}
