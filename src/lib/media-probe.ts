import { ALL_FORMATS, BlobSource, BufferSource, Input, UrlSource, type Source } from "mediabunny";

export interface MediaInfo {
  durationSeconds: number;
  hasVideo: boolean;
  hasAudio: boolean;
  width: number | null;
  height: number | null;
  /** Average frame rate of the video track, or null without video. */
  fps: number | null;
}

/** Packets sampled to estimate the frame rate; enough for a stable average without reading the whole file. */
const FPS_SAMPLE_PACKETS = 120;

function sourceFor(source: string | Uint8Array | Blob): Source {
  if (typeof source === "string") return new UrlSource(source);
  if (source instanceof Uint8Array) return new BufferSource(source);
  return new BlobSource(source);
}

/**
 * Read duration, dimensions and frame rate from a media file without
 * downloading all of it (UrlSource issues range requests). Used to price
 * per-second fal jobs from the real file rather than a client-sent number.
 * Runs on the server (URL, bytes) and in the browser (File).
 */
export async function probeMedia(source: string | Uint8Array | Blob): Promise<MediaInfo> {
  const input = new Input({ source: sourceFor(source), formats: ALL_FORMATS });
  try {
    const [durationSeconds, video, audio] = await Promise.all([
      input.computeDuration(),
      input.getPrimaryVideoTrack(),
      input.getPrimaryAudioTrack(),
    ]);
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      throw new Error("Could not read the media duration");
    }
    let fps: number | null = null;
    if (video) {
      const stats = await video.computePacketStats(FPS_SAMPLE_PACKETS);
      fps = Number.isFinite(stats.averagePacketRate) && stats.averagePacketRate > 0 ? stats.averagePacketRate : null;
    }
    return {
      durationSeconds,
      hasVideo: !!video,
      hasAudio: !!audio,
      width: video ? video.displayWidth : null,
      height: video ? video.displayHeight : null,
      fps,
    };
  } finally {
    input.dispose();
  }
}
