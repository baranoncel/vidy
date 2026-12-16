import { describe, expect, it } from "vitest";
import { AUDIO, deepFreeze, fixture, seqIds, without } from "./__fixtures__/fixtures";
import {
  addAsset,
  addTrack,
  CommandError,
  findItem,
  findTrack,
  generateCaptions,
  captionSegmentsForClip,
  moveTrack,
  removeAsset,
  removeTrack,
  setCanvas,
  updateAsset,
  updateTrack,
} from "./commands";
import type { CaptionItem, Project } from "./schema";

const frozen = () => deepFreeze(fixture());
const lockTrack = (p: Project, index: number): Project => ({
  ...p,
  tracks: p.tracks.map((t, i) => (i === index ? { ...t, locked: true } : t)),
});

function expectCode(fn: () => unknown, code: string, fragment?: string) {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(CommandError);
    expect((err as CommandError).code).toBe(code);
    if (fragment) expect((err as Error).message).toContain(fragment);
    return;
  }
  throw new Error("expected a CommandError");
}

describe("assets", () => {
  it("addAsset generates an id and validates the asset", () => {
    const draft = without(AUDIO, "id");
    const next = addAsset(frozen(), { asset: draft }, seqIds("a"));
    expect(next.assets["a-1"]).toMatchObject({ id: "a-1", kind: "audio" });
    expectCode(() => addAsset(frozen(), { asset: AUDIO }), "INVALID_ARGUMENT", "already in use");
    expectCode(() => addAsset(frozen(), { asset: { ...draft, durationMs: undefined } }), "INVALID_ARGUMENT", "durationMs");
  });

  it("updateAsset patches metadata but not identity", () => {
    const next = updateAsset(frozen(), { assetId: "aud", patch: { transcript: { language: "en", words: [] }, name: "x" } });
    expect(next.assets.aud).toMatchObject({ name: "x", transcript: { language: "en" } });
    expectCode(() => updateAsset(frozen(), { assetId: "aud", patch: { kind: "video" } as never }), "INVALID_ARGUMENT");
    expectCode(() => updateAsset(frozen(), { assetId: "vid", patch: { durationMs: 4000 } }), "INVALID_PROJECT", "only 4000 ms");
    expectCode(() => updateAsset(frozen(), { assetId: "zz", patch: {} }), "NOT_FOUND");
  });

  it("removeAsset also removes its clips", () => {
    const next = removeAsset(frozen(), { assetId: "vid" });
    expect(next.assets.vid).toBeUndefined();
    expect(next.tracks[0].items).toEqual([]);
    expect(next.tracks[2].items).toHaveLength(1);
    expectCode(() => removeAsset(lockTrack(frozen(), 0), { assetId: "vid" }), "LOCKED");
    expect(removeAsset(lockTrack(frozen(), 1), { assetId: "vid" }).tracks[0].items).toEqual([]);
    expectCode(() => removeAsset(frozen(), { assetId: "zz" }), "NOT_FOUND");
  });

  it("setCanvas changes size and fps but keeps item timing", () => {
    const p = frozen();
    const next = setCanvas(p, { width: 1080, height: 1920, fps: 60, backgroundColor: "#111111" });
    expect([next.width, next.height, next.fps, next.backgroundColor]).toEqual([1080, 1920, 60, "#111111"]);
    expect(next.tracks).toBe(p.tracks);
    expect(setCanvas(p, { durationMode: { fixedMs: 5000 } }).durationMode).toEqual({ fixedMs: 5000 });
    expectCode(() => setCanvas(p, { width: 1081 }), "INVALID_PROJECT", "even");
    expectCode(() => setCanvas(p, { fps: 29 as never }), "INVALID_PROJECT", "fps");
  });
});

describe("tracks", () => {
  it("addTrack inserts at an index with a numbered default name", () => {
    const next = addTrack(frozen(), { kind: "video", index: 0 }, seqIds("t"));
    expect(next.tracks[0]).toMatchObject({ id: "t-1", kind: "video", name: "Video 2", items: [] });
    const top = addTrack(frozen(), { kind: "overlay", name: "Logos" }, seqIds("t"));
    expect(top.tracks[4]).toMatchObject({ name: "Logos", kind: "overlay" });
    expect(addTrack(frozen(), { kind: "caption" }, seqIds()).tracks[4].captionStyle?.preset).toBe("clean");
  });

  it("addTrack rejects bad indexes and duplicate ids", () => {
    expectCode(() => addTrack(frozen(), { kind: "video", index: 9 }), "INVALID_ARGUMENT");
    expectCode(() => addTrack(frozen(), { kind: "video", id: "v1" }), "INVALID_ARGUMENT");
  });

  it("removeTrack and moveTrack", () => {
    expect(removeTrack(frozen(), { trackId: "t1" }).tracks.map((t) => t.id)).toEqual(["v1", "au1", "cc1"]);
    expectCode(() => removeTrack(lockTrack(frozen(), 1), { trackId: "t1" }), "LOCKED");
    expect(moveTrack(frozen(), { trackId: "cc1", toIndex: 0 }).tracks.map((t) => t.id)).toEqual(["cc1", "v1", "t1", "au1"]);
    expect(moveTrack(frozen(), { trackId: "v1", toIndex: 3 }).tracks.map((t) => t.id)).toEqual(["t1", "au1", "cc1", "v1"]);
    expectCode(() => moveTrack(frozen(), { trackId: "v1", toIndex: 4 }), "INVALID_ARGUMENT");
    expectCode(() => moveTrack(frozen(), { trackId: "nope", toIndex: 0 }), "NOT_FOUND");
  });

  it("updateTrack sets flags, merges caption style and can unlock", () => {
    const next = updateTrack(frozen(), { trackId: "cc1", patch: { muted: true, captionStyle: { preset: "karaoke" } } });
    const cc = findTrack(next, "cc1");
    expect(cc?.muted).toBe(true);
    expect(cc?.captionStyle).toMatchObject({ preset: "karaoke", maxWordsPerLine: 4 });
    expect(updateTrack(lockTrack(frozen(), 0), { trackId: "v1", patch: { locked: false } }).tracks[0].locked).toBe(false);
    expectCode(() => updateTrack(frozen(), { trackId: "v1", patch: { captionStyle: { fontSize: 3 } } }), "INCOMPATIBLE");
    expectCode(() => updateTrack(frozen(), { trackId: "v1", patch: { kind: "audio" } as never }), "INVALID_ARGUMENT");
    expectCode(() => updateTrack(frozen(), { trackId: "cc1", patch: { captionStyle: { fontSize: -1 } } }), "INVALID_PROJECT");
  });
});

describe("captions from transcript", () => {
  it("maps words through a 1x clip with trimStart and splits on long gaps", () => {
    const segments = captionSegmentsForClip(frozen(), "c1");
    expect(segments.map((s) => [s.start, s.duration, s.words.map((w) => w.text)])).toEqual([
      [0, 200, ["world"]],
      [1000, 400, ["again"]],
    ]);
  });

  it("maps words through a 2x clip and honours wordsPerSegment", () => {
    const all = captionSegmentsForClip(frozen(), "c2");
    expect(all.map((s) => [s.start, s.duration])).toEqual([[4000, 1200]]);
    const pairs = captionSegmentsForClip(frozen(), "c2", { wordsPerSegment: 2 });
    expect(pairs.map((s) => [s.start, s.duration, s.words.length])).toEqual([[4000, 350, 2], [4400, 800, 2]]);
    expect(pairs[0].words[1]).toMatchObject({ text: "um", startMs: 4250, endMs: 4350, timestampMs: 4300 });
  });

  it("generateCaptions adds a caption track on top by default", () => {
    const next = generateCaptions(frozen(), { clipId: "c2" }, seqIds());
    expect(next.tracks[4]).toMatchObject({ id: "id-1", kind: "caption" });
    expect(findItem(next, "id-2")?.item).toMatchObject({ type: "caption", start: 4000 });
    const into = generateCaptions(frozen(), { clipId: "c2", trackId: "cc1" }, seqIds());
    expect((into.tracks[3].items[1] as CaptionItem).words).toHaveLength(4);
  });

  it("generateCaptions rejects bad inputs", () => {
    expectCode(() => generateCaptions(frozen(), { clipId: "c1", trackId: "cc1" }), "OVERLAP");
    expectCode(() => generateCaptions(frozen(), { clipId: "c2", trackId: "v1" }), "INCOMPATIBLE");
    expectCode(() => generateCaptions(lockTrack(frozen(), 3), { clipId: "c2", trackId: "cc1" }), "LOCKED");
    expectCode(() => generateCaptions(frozen(), { clipId: "a1" }), "NOT_FOUND", "no transcript");
    expectCode(() => generateCaptions(frozen(), { clipId: "x1" }), "INCOMPATIBLE");
  });
});
