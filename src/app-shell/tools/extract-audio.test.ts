import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { probeMedia } from "@/lib/media-probe";
import { extractAudio, NoAudioError } from "./extract-audio";

const fixture = (name: string) => new Blob([readFileSync(path.join(__dirname, "../../test-fixtures", name))]);

describe("extractAudio", () => {
  it("copies AAC from an mp4 into an audio-only m4a", async () => {
    const out = await extractAudio(fixture("3s-320x180.mp4"), "clip.mp4");
    expect(out.name).toBe("clip.m4a");
    expect(out.type).toBe("audio/mp4");
    const info = await probeMedia(out);
    expect(info).toMatchObject({ hasVideo: false, hasAudio: true });
    expect(info.durationSeconds).toBeGreaterThan(2.9);
  });

  it("copies AAC out of a QuickTime .mov", async () => {
    const out = await extractAudio(fixture("1s.mov"), "take.mov");
    expect(out.name).toBe("take.m4a");
    expect(await probeMedia(out)).toMatchObject({ hasVideo: false, hasAudio: true });
  });

  it("reports a video without sound", async () => {
    await expect(extractAudio(fixture("1s-silent.mp4"), "silent.mp4")).rejects.toBeInstanceOf(NoAudioError);
  });
});
