import { describe, expect, it } from "vitest";
import { initialOptions, type SourceInfo } from "./ops";
import { CONTAINER_CODECS, MP3_BITRATE, buildMediaPlan, compressionBitrates, containerFor, sourceBitrates } from "./plan";

const MP4: SourceInfo = {
  name: "clip.mp4",
  bytes: 25_000_000,
  container: "mp4",
  duration: 6,
  video: { width: 1920, height: 1080, codec: "avc", frameRate: 30, bitrate: 32_000_000 },
  audio: { codec: "aac", sampleRate: 44_100, channels: 2, bitrate: 160_000 },
};
const WEBM: SourceInfo = { ...MP4, name: "rec.webm", container: "webm", video: { ...MP4.video!, codec: "vp9" }, audio: { ...MP4.audio!, codec: "opus" } };
const SILENT: SourceInfo = { ...MP4, audio: null };

describe("buildMediaPlan: converters", () => {
  it("saves MP4 with H.264 first and AAC first", () => {
    const plan = buildMediaPlan("to-mp4", initialOptions("to-mp4"), WEBM);
    expect(plan.format).toBe("mp4");
    expect(plan.mime).toBe("video/mp4");
    expect(plan.filename).toBe("rec.mp4");
    expect(plan.video).toEqual({ codecs: ["avc", "hevc"] });
    expect(plan.audio).toEqual({ codecs: ["aac", "opus"] });
  });

  it("saves WebM with VP9 and Opus", () => {
    const plan = buildMediaPlan("to-webm", initialOptions("to-webm"), MP4);
    expect(plan.format).toBe("webm");
    expect(plan.filename).toBe("clip.webm");
    expect(plan.video).toEqual({ codecs: CONTAINER_CODECS.webm.video });
    expect(plan.audio).toEqual({ codecs: CONTAINER_CODECS.webm.audio });
  });

  it("uses the chosen container in the general converter", () => {
    const plan = buildMediaPlan("convert", { ...initialOptions("convert"), container: "mov" }, MP4);
    expect(plan.format).toBe("mov");
    expect(plan.mime).toBe("video/quicktime");
  });

  it("drops the audio plan when the source has no sound", () => {
    expect(buildMediaPlan("to-mp4", initialOptions("to-mp4"), SILENT).audio).toEqual({ discard: true });
  });
});

describe("buildMediaPlan: audio", () => {
  it("encodes MP3 at 192 kbps with no video", () => {
    const plan = buildMediaPlan("to-mp3", initialOptions("to-mp3"), MP4);
    expect(plan).toMatchObject({ format: "mp3", mime: "audio/mpeg", filename: "clip.mp3", video: { discard: true } });
    expect(plan.audio).toEqual({ codecs: ["mp3"], bitrate: MP3_BITRATE });
  });

  it("extracts M4A as AAC without a bitrate, so AAC is copied", () => {
    const plan = buildMediaPlan("extract-audio", initialOptions("extract-audio"), MP4);
    expect(plan).toMatchObject({ format: "m4a", filename: "clip-audio.m4a" });
    expect(plan.audio).toEqual({ codecs: ["aac"] });
  });

  it("saves WAV as 16-bit PCM", () => {
    const plan = buildMediaPlan("audio-convert", { ...initialOptions("audio-convert"), audioFormat: "wav" }, MP4);
    expect(plan).toMatchObject({ format: "wav", mime: "audio/wav", filename: "clip.wav" });
    expect(plan.audio).toEqual({ codecs: ["pcm-s16"] });
  });
});

describe("buildMediaPlan: editing", () => {
  it("mutes by discarding audio and copying the video", () => {
    const plan = buildMediaPlan("mute", initialOptions("mute"), WEBM);
    expect(plan).toMatchObject({ format: "webm", filename: "rec-muted.webm", video: { codecs: [] }, audio: { discard: true } });
  });

  it("trims with an exact range and no copying", () => {
    const plan = buildMediaPlan("trim", { ...initialOptions("trim"), start: 1, end: 3.5 }, MP4);
    expect(plan.trim).toEqual({ start: 1, end: 3.5 });
    expect(plan.copy).toBe(false);
    expect(plan.filename).toBe("clip-trimmed.mp4");
  });

  it("trims to the end of the file when no end is set", () => {
    expect(buildMediaPlan("trim", { ...initialOptions("trim"), start: 2 }, MP4).trim).toEqual({ start: 2, end: 6 });
  });

  it("crops from the center to the chosen shape", () => {
    const plan = buildMediaPlan("crop", { ...initialOptions("crop"), aspect: "1:1" }, MP4);
    expect(plan.video).toMatchObject({ crop: { left: 420, top: 0, width: 1080, height: 1080 }, forceTranscode: true });
  });

  it("resizes to the preset with the chosen fit", () => {
    const plan = buildMediaPlan("resize", { ...initialOptions("resize"), resize: "landscape", fit: "cover" }, MP4);
    expect(plan.video).toMatchObject({ width: 1920, height: 1080, fit: "cover" });
  });

  it("bakes rotation into the pixels", () => {
    const plan = buildMediaPlan("rotate", { ...initialOptions("rotate"), rotation: 270 }, MP4);
    expect(plan.video).toMatchObject({ rotate: 270, allowTransformationMetadata: false });
  });

  it("flips vertically as a half turn plus a mirror", () => {
    expect(buildMediaPlan("flip", { ...initialOptions("flip"), flip: "horizontal" }, MP4).video).toMatchObject({ flip: true, rotate: 0 });
    expect(buildMediaPlan("flip", { ...initialOptions("flip"), flip: "vertical" }, MP4).video).toMatchObject({ flip: true, rotate: 180 });
  });

  it("names speed changes after the factor and re-encodes both tracks", () => {
    const plan = buildMediaPlan("speed", { ...initialOptions("speed"), speed: 0.5 }, MP4);
    expect(plan.speed).toBe(0.5);
    expect(plan.filename).toBe("clip-0.5x.mp4");
    expect(plan.video).toMatchObject({ forceTranscode: true });
    expect(plan.audio).toMatchObject({ forceTranscode: true });
  });

  it("keeps the input container, and saves MKV input as MP4", () => {
    expect(containerFor(WEBM)).toBe("webm");
    expect(containerFor({ ...MP4, container: null })).toBe("mp4");
  });
});

describe("compression", () => {
  it("measures source bitrates, or estimates them from the file size", () => {
    expect(sourceBitrates(MP4)).toEqual({ video: 32_000_000, audio: 160_000 });
    const estimated = sourceBitrates({ ...MP4, video: { ...MP4.video!, bitrate: null }, audio: { ...MP4.audio!, bitrate: null } });
    expect(estimated.audio).toBe(128_000);
    expect(estimated.video).toBeCloseTo((25_000_000 * 8) / 6 - 128_000);
  });

  it("sets the video bitrate from pixels and frame rate when the source is heavy", () => {
    const r = compressionBitrates(MP4, "balanced", { width: 1920, height: 1080 });
    expect(r.video).toBe(Math.round(1920 * 1080 * 30 * 0.06));
    expect(r.audio).toBe(96_000);
    expect(r.copyAudio).toBe(false);
  });

  it("never targets more than a share of the source's own video bitrate", () => {
    const light = { ...MP4, video: { ...MP4.video!, bitrate: 1_000_000 } };
    for (const level of ["small", "balanced", "quality"] as const) {
      expect(compressionBitrates(light, level, { width: 1920, height: 1080 }).video).toBeLessThan(1_000_000);
    }
  });

  it("copies AAC sound that is already below the level's bitrate", () => {
    const r = compressionBitrates({ ...MP4, audio: { ...MP4.audio!, bitrate: 64_000 } }, "balanced", { width: 1280, height: 720 });
    expect(r).toMatchObject({ audio: 64_000, copyAudio: true });
  });

  it("downscales with an explicit fit, and always writes MP4", () => {
    const plan = buildMediaPlan("compress", { ...initialOptions("compress"), shortSide: 720 }, WEBM);
    expect(plan.format).toBe("mp4");
    expect(plan.video).toMatchObject({ width: 1280, height: 720, fit: "fill", forceTranscode: true });
  });

  it("keeps the resolution when Original is chosen", () => {
    const plan = buildMediaPlan("compress", initialOptions("compress"), MP4);
    expect(plan.video).not.toHaveProperty("width");
  });
});
