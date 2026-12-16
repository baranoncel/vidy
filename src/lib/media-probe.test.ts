import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { probeMedia } from "./media-probe";

const fixture = (name: string) => new Uint8Array(readFileSync(path.join(__dirname, "../test-fixtures", name)));

describe("probeMedia", () => {
  it("reads duration, size and tracks of an mp4", async () => {
    const info = await probeMedia(fixture("3s-320x180.mp4"));
    expect(info.durationSeconds).toBeGreaterThan(2.9);
    expect(info.durationSeconds).toBeLessThan(3.2);
    expect(info).toMatchObject({ hasVideo: true, hasAudio: true, width: 320, height: 180 });
  });

  it("reads the frame rate of a 30 fps video", async () => {
    const info = await probeMedia(fixture("3s-320x180.mp4"));
    expect(info.fps).not.toBeNull();
    expect(info.fps!).toBeGreaterThan(29.5);
    expect(info.fps!).toBeLessThan(30.5);
  });

  it("reads a Blob the way the browser passes a File", async () => {
    const info = await probeMedia(new Blob([fixture("3s-320x180.mp4")]));
    expect(info).toMatchObject({ hasVideo: true, width: 320, height: 180 });
  });

  it("reads an audio-only mp3", async () => {
    const info = await probeMedia(fixture("2s.mp3"));
    expect(info.durationSeconds).toBeGreaterThan(1.9);
    expect(info.durationSeconds).toBeLessThan(2.2);
    expect(info).toMatchObject({ hasVideo: false, hasAudio: true, width: null, height: null, fps: null });
  });

  it("rejects bytes that are not media", async () => {
    await expect(probeMedia(new TextEncoder().encode("not a video"))).rejects.toThrow();
  });
});
