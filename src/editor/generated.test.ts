import { describe, expect, it } from "vitest";
import { addAsset, addItem, createEmptyProject, newMediaItem, parseProject, type Project } from "@/editor/model";
import { applyGeneratedMedia } from "./generated";

const PLACEHOLDER = "/editor/generating.svg";

function withGenerating(kind: "audio" | "image", durationMs: number, clipMs: number): Project {
  let p = createEmptyProject({ id: "p", name: "Gen" });
  p = addAsset(p, {
    asset: { id: "gen-1", kind, name: "Voiceover", src: PLACEHOLDER, durationMs, hasAudio: kind === "audio", generationJobId: "job1", ...(kind === "image" ? { width: 16, height: 16 } : {}) },
  });
  return addItem(p, { item: newMediaItem({ assetId: "gen-1", duration: clipMs, id: "clip" }), placement: "new-track" });
}

const clip = (p: Project) => p.tracks.flatMap((t) => t.items).find((i) => i.id === "clip")!;

describe("applyGeneratedMedia", () => {
  it("swaps in a voiceover shorter than the estimate (the case that used to fail)", () => {
    const next = applyGeneratedMedia(withGenerating("audio", 8400, 8400), "gen-1", "https://cdn.vidy.ai/v.mp3", { durationMs: 7300 });
    expect(next.assets["gen-1"]).toMatchObject({ src: "https://cdn.vidy.ai/v.mp3", durationMs: 7300 });
    expect(next.assets["gen-1"].generationJobId).toBeUndefined();
    expect(clip(next).duration).toBe(7300);
    expect(() => parseProject(next)).not.toThrow();
  });

  it("lets a voiceover run its full length when it is longer than the estimate", () => {
    const next = applyGeneratedMedia(withGenerating("audio", 6000, 6000), "gen-1", "https://cdn.vidy.ai/v.mp3", { durationMs: 9100 });
    expect(clip(next).duration).toBe(9100);
    expect(() => parseProject(next)).not.toThrow();
  });

  it("takes an image's real size and keeps its clip length", () => {
    const next = applyGeneratedMedia(withGenerating("image", 5000, 5000), "gen-1", "https://cdn.vidy.ai/i.jpg", { width: 1080, height: 1920 });
    expect(next.assets["gen-1"]).toMatchObject({ width: 1080, height: 1920, src: "https://cdn.vidy.ai/i.jpg" });
    expect(clip(next).duration).toBe(5000);
  });

  it("leaves the project alone when the asset was deleted meanwhile", () => {
    const p = createEmptyProject({ id: "p", name: "Gen" });
    expect(applyGeneratedMedia(p, "gen-1", "https://x/y.mp3", { durationMs: 1000 })).toBe(p);
  });
});
