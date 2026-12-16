/**
 * Runs a MediaPlan with Mediabunny and WebCodecs, entirely in the browser.
 * The file is read from the user's disk through a Blob and the result is
 * built in memory; nothing is uploaded.
 */

import type { AudioCodec, AudioSample, ConversionAudioOptions, ConversionVideoOptions, InputAudioTrack, InputVideoTrack, VideoCodec, VideoSample } from "mediabunny";
import { ToolCanceledError, ToolError, UNSUPPORTED_FILE, discardMessage } from "./errors";
import type { SourceInfo, VideoContainer } from "./ops";
import type { Rect } from "./geometry";
import type { AudioPlan, MediaPlan, VideoPlan } from "./plan";

type Mediabunny = typeof import("mediabunny");

export interface RunHooks {
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
}

export interface ToolResult {
  blob: Blob;
  filename: string;
  kind: "video" | "audio" | "image";
  /** What the output contains, read back from the file itself. */
  info: { width?: number; height?: number; duration?: number; hasAudio?: boolean };
  warnings: string[];
}

/** Packets read to estimate frame rate and bitrate. MP4 reads these from its index; WebM reads ahead in the file. */
const PACKETS_FOR_STATS = 600;

export function loadMediabunny(): Promise<Mediabunny> {
  return import("mediabunny");
}

function containerOf(mime: string): VideoContainer | null {
  if (mime === "video/mp4" || mime === "audio/mp4") return "mp4";
  if (mime === "video/quicktime") return "mov";
  if (mime === "video/webm" || mime === "audio/webm") return "webm";
  return null;
}

/** Reads duration, tracks and codecs. Throws a ToolError for files we cannot read. */
export async function probeMedia(file: Blob, name: string): Promise<SourceInfo> {
  const mb = await loadMediabunny();
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    if (!(await input.canRead())) throw new ToolError(UNSUPPORTED_FILE);
    const format = await input.getFormat();
    const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
    if (!video && !audio) throw new ToolError("This file has no video or sound in it.");
    const duration = await input.computeDuration();
    return {
      name,
      bytes: file.size,
      container: containerOf(format.mimeType),
      duration,
      video: video ? await describeVideo(video) : null,
      audio: audio ? await describeAudio(audio) : null,
    };
  } catch (error) {
    if (error instanceof ToolError) throw error;
    if (error instanceof Error && error.name === "UnsupportedInputFormatError") throw new ToolError(UNSUPPORTED_FILE);
    throw error;
  } finally {
    input.dispose();
  }
}

function finite(n: number | undefined): number | null {
  return n !== undefined && Number.isFinite(n) && n > 0 ? n : null;
}

async function describeVideo(track: InputVideoTrack): Promise<NonNullable<SourceInfo["video"]>> {
  const [width, height, codec, stats] = await Promise.all([
    track.getDisplayWidth(),
    track.getDisplayHeight(),
    track.getCodec(),
    track.computePacketStats(PACKETS_FOR_STATS).catch(() => null),
  ]);
  return { width, height, codec, frameRate: finite(stats?.averagePacketRate), bitrate: finite(stats?.averageBitrate) };
}

async function describeAudio(track: InputAudioTrack): Promise<NonNullable<SourceInfo["audio"]>> {
  const [codec, sampleRate, channels, stats] = await Promise.all([
    track.getCodec(),
    track.getSampleRate(),
    track.getNumberOfChannels(),
    track.computePacketStats(PACKETS_FOR_STATS).catch(() => null),
  ]);
  return { codec, sampleRate, channels, bitrate: finite(stats?.averageBitrate) };
}

let mp3EncoderReady: Promise<void> | null = null;

/** Browsers have no native MP3 encoder, so the LAME build is loaded the first time MP3 is asked for. */
function ensureMp3Encoder(mb: Mediabunny): Promise<void> {
  mp3EncoderReady ??= (async () => {
    if (await mb.canEncodeAudio("mp3")) return;
    const { registerMp3Encoder } = await import("@mediabunny/mp3-encoder");
    registerMp3Encoder();
  })();
  return mp3EncoderReady;
}

async function pickVideoCodec(mb: Mediabunny, plan: VideoPlan, source: SourceInfo, canCopy: boolean): Promise<VideoCodec | undefined> {
  if (!plan.codecs.length) return undefined;
  const sourceCodec = source.video?.codec as VideoCodec | null | undefined;
  // Only the first choice is copied as is; the others are fallbacks for browsers that cannot encode it.
  if (canCopy && !plan.forceTranscode && sourceCodec === plan.codecs[0]) return sourceCodec;
  const width = plan.width ?? plan.crop?.width ?? source.video?.width;
  const height = plan.height ?? plan.crop?.height ?? source.video?.height;
  const usable = await mb.getEncodableVideoCodecs(plan.codecs, { width, height });
  return usable[0] ?? plan.codecs[0];
}

async function pickAudioCodec(mb: Mediabunny, plan: AudioPlan, source: SourceInfo, canCopy: boolean): Promise<AudioCodec | undefined> {
  if (!plan.codecs.length) return undefined;
  if (plan.codecs.includes("mp3")) await ensureMp3Encoder(mb);
  const sourceCodec = source.audio?.codec as AudioCodec | null | undefined;
  if (canCopy && !plan.forceTranscode && sourceCodec === plan.codecs[0]) return sourceCodec;
  const usable = await mb.getEncodableAudioCodecs(plan.codecs, { numberOfChannels: source.audio?.channels, sampleRate: source.audio?.sampleRate });
  return usable[0] ?? plan.codecs[0];
}

function outputFormat(mb: Mediabunny, format: MediaPlan["format"]) {
  switch (format) {
    case "mp4":
    case "m4a":
      return new mb.Mp4OutputFormat();
    case "mov":
      return new mb.MovOutputFormat();
    case "webm":
      return new mb.WebMOutputFormat();
    case "mp3":
      return new mb.Mp3OutputFormat();
    case "wav":
      return new mb.WavOutputFormat();
  }
}

/**
 * Crops each frame by drawing the whole frame at a negative offset onto a
 * crop-sized canvas, which clips it. In testing, WebKit ignored both
 * Mediabunny's crop option and drawImage source rectangles for video frames
 * (the whole frame was squeezed into the crop size); this works in every engine.
 */
function cropFrames(rect: Rect, frame: { width: number; height: number }) {
  const canvas = new OffscreenCanvas(rect.width, rect.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ToolError("This browser could not create an image canvas.");
  return (sample: VideoSample) => {
    sample.draw(ctx, -rect.left, -rect.top, frame.width, frame.height);
    return canvas;
  };
}

/** Speeds video up or down by rescaling every frame's timestamp. */
function retimeVideo(speed: number) {
  return (sample: VideoSample) => {
    sample.setTimestamp(sample.timestamp / speed);
    sample.setDuration(sample.duration / speed);
    return sample;
  };
}

/**
 * Speeds sound up or down like a tape: the audio is first resampled to
 * rate / speed, then the same samples are played back at the original rate.
 * Duration changes by exactly the same factor as the video, and pitch moves with it.
 */
function retimeAudio(mb: Mediabunny, speed: number, rate: number) {
  return (sample: AudioSample) => {
    const channels = sample.numberOfChannels;
    const data = new Float32Array(sample.numberOfFrames * channels);
    sample.copyTo(data, { planeIndex: 0, format: "f32" });
    const out = new mb.AudioSample({ data, format: "f32", numberOfChannels: channels, sampleRate: rate, timestamp: sample.timestamp / speed });
    sample.close();
    return out;
  };
}

async function videoOptions(mb: Mediabunny, plan: MediaPlan, source: SourceInfo): Promise<ConversionVideoOptions> {
  if (plan.video.discard) return { discard: true };
  const v = plan.video;
  const codec = await pickVideoCodec(mb, v, source, plan.copy !== false && !plan.speed);
  return {
    ...(codec ? { codec } : {}),
    ...(v.width ? { width: v.width } : {}),
    ...(v.height ? { height: v.height } : {}),
    ...(v.fit ? { fit: v.fit } : {}),
    ...(v.crop && source.video ? { process: cropFrames(v.crop, source.video), processedWidth: v.crop.width, processedHeight: v.crop.height } : {}),
    ...(v.rotate ? { rotate: v.rotate } : {}),
    ...(v.flip ? { flip: v.flip } : {}),
    ...(v.allowTransformationMetadata === false ? { allowTransformationMetadata: false } : {}),
    ...(v.forceTranscode ? { forceTranscode: true } : {}),
    ...(v.bitrate ? { quality: new mb.Quality({ bitrate: v.bitrate }) } : {}),
    ...(plan.speed ? { process: retimeVideo(plan.speed) } : {}),
  };
}

async function audioOptions(mb: Mediabunny, plan: MediaPlan, source: SourceInfo): Promise<ConversionAudioOptions> {
  if (plan.audio.discard || !source.audio) return { discard: true };
  const a = plan.audio;
  const codec = await pickAudioCodec(mb, a, source, plan.copy !== false && !plan.speed);
  const rate = source.audio.sampleRate;
  return {
    ...(codec ? { codec } : {}),
    ...(a.forceTranscode ? { forceTranscode: true } : {}),
    ...(a.bitrate ? { quality: new mb.Quality({ bitrate: a.bitrate }) } : {}),
    ...(plan.speed
      ? { sampleRate: Math.round(rate / plan.speed), processedSampleRate: rate, process: retimeAudio(mb, plan.speed, rate) }
      : {}),
  };
}

/** Converts the file according to the plan and reads the result back to report what it contains. */
export async function runMediaPlan(file: Blob, plan: MediaPlan, source: SourceInfo, hooks: RunHooks): Promise<ToolResult> {
  const mb = await loadMediabunny();
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const target = new mb.BufferTarget();
    const output = new mb.Output({ format: outputFormat(mb, plan.format), target });
    const conversion = await mb.Conversion.init({
      input,
      output,
      tracks: "primary",
      video: await videoOptions(mb, plan, source),
      audio: await audioOptions(mb, plan, source),
      ...(plan.trim ? { trim: plan.trim } : {}),
      ...(plan.copy === false ? { copy: false as const } : {}),
      showWarnings: false,
    });
    const lost = await Promise.all(
      conversion.discardedTracks
        .filter((d) => d.reason !== "discarded_by_user")
        .map(async (d) => {
          const kind = d.track.type === "video" ? ("video" as const) : ("audio" as const);
          const wanted = kind === "video" ? plan.video : plan.audio;
          const target = "codecs" in wanted ? (wanted.codecs[0] ?? null) : null;
          return { kind, message: discardMessage(kind, d.reason, await d.track.getCodec(), target) };
        }),
    );
    // A video tool that would silently drop the picture is a failure, not a result.
    const lostVideo = lost.find((l) => l.kind === "video");
    if (lostVideo) throw new ToolError(lostVideo.message);
    if (!conversion.isValid || conversion.utilizedTracks.length === 0) throw new ToolError(lost[0]?.message ?? "This file could not be converted.");
    const problems = lost.map((l) => `${l.message} The result has no sound.`);

    const abort = () => void conversion.cancel();
    hooks.signal.addEventListener("abort", abort, { once: true });
    conversion.onProgress = (p) => hooks.onProgress(p);
    try {
      await conversion.execute();
    } catch (error) {
      if (hooks.signal.aborted || (error instanceof Error && error.name === "ConversionCanceledError")) throw new ToolCanceledError();
      throw error;
    } finally {
      hooks.signal.removeEventListener("abort", abort);
    }
    const bytes = target.buffer;
    if (!bytes || bytes.byteLength === 0) throw new ToolError("The conversion finished but produced an empty file.");
    const blob = new Blob([bytes], { type: plan.mime });
    const out = await probeMedia(blob, plan.filename);
    return {
      blob,
      filename: plan.filename,
      kind: out.video ? "video" : "audio",
      info: { width: out.video?.width, height: out.video?.height, duration: out.duration, hasAudio: Boolean(out.audio) },
      warnings: problems,
    };
  } finally {
    input.dispose();
  }
}
