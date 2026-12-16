import { ALL_FORMATS, BufferSource, Input, UrlSource, type Source } from "mediabunny";

export interface MediaInfo {
  durationSeconds: number;
  hasVideo: boolean;
  hasAudio: boolean;
  width: number | null;
  height: number | null;
}

/**
 * Read duration and dimensions from a media file without downloading all of
 * it (UrlSource issues range requests). Used to price per-second and
 * per-minute fal jobs from the real file rather than a client-sent number.
 */
export async function probeMedia(source: string | Uint8Array): Promise<MediaInfo> {
  const src: Source = typeof source === "string" ? new UrlSource(source) : new BufferSource(source);
  const input = new Input({ source: src, formats: ALL_FORMATS });
  try {
    const [durationSeconds, video, audio] = await Promise.all([
      input.computeDuration(),
      input.getPrimaryVideoTrack(),
      input.getPrimaryAudioTrack(),
    ]);
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      throw new Error("Could not read the media duration");
    }
    return {
      durationSeconds,
      hasVideo: !!video,
      hasAudio: !!audio,
      width: video ? video.displayWidth : null,
      height: video ? video.displayHeight : null,
    };
  } finally {
    input.dispose();
  }
}
