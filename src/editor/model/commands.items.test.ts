import { describe, expect, it } from "vitest";
import { deepFreeze, fixture, media, seqIds, text, word } from "./__fixtures__/fixtures";
import { addItem, CommandError, deleteItems, duplicateItem, findItem, moveItem, updateItem } from "./commands";
import { newCaptionItem, newMediaItem, newShapeItem, newTextItem } from "./factory";
import type { CaptionItem, MediaItem, Project } from "./schema";

const frozen = () => deepFreeze(fixture());
const ids = (p: Project, trackIndex: number) => p.tracks[trackIndex].items.map((i) => [i.id, i.start, i.duration]);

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

describe("addItem", () => {
  it("inserts sorted into the given track with a generated id", () => {
    const p = frozen();
    const next = addItem(p, { trackId: "v1", item: newMediaItem({ assetId: "img", start: 6000, duration: 500 }) }, seqIds());
    expect(ids(next, 0)).toEqual([["c1", 0, 4000], ["c2", 4000, 2000], ["id-1", 6000, 500]]);
    expect(p.tracks[0].items).toHaveLength(2);
  });

  it("throws on overlap by default", () => {
    expectCode(
      () => addItem(frozen(), { trackId: "v1", item: { ...newMediaItem({ assetId: "img", start: 3500, duration: 100 }), id: "n" } }),
      "OVERLAP",
      'would overlap item "c1"',
    );
  });

  it("first-free places at the earliest gap that fits", () => {
    const p = addItem(frozen(), { trackId: "v1", item: media("gap", 7000, 1000) });
    const next = addItem(p, { trackId: "v1", item: newMediaItem({ assetId: "img", start: 500, duration: 1500 }), placement: "first-free" }, seqIds());
    expect(findItem(next, "id-1")?.item.start).toBe(8000);
    const small = addItem(p, { trackId: "v1", item: newMediaItem({ assetId: "img", start: 500, duration: 1000 }), placement: "first-free" }, seqIds());
    expect(findItem(small, "id-1")?.item.start).toBe(6000);
  });

  it("new-track creates a track directly above on conflict, reusing a free one first", () => {
    const next = addItem(frozen(), { trackId: "v1", item: media("n1", 1000, 1000), placement: "new-track" }, seqIds("t"));
    expect(next.tracks.map((t) => t.id)).toEqual(["v1", "t-1", "t1", "au1", "cc1"]);
    expect(next.tracks[1]).toMatchObject({ kind: "video", name: "Video 2", items: [{ id: "n1", start: 1000 }] });
    const again = addItem(next, { trackId: "v1", item: media("n2", 3000, 500), placement: "new-track" }, seqIds("u"));
    expect(again.tracks).toHaveLength(5);
    expect(findItem(again, "n2")?.track.id).toBe("t-1");
  });

  it("new-track for captions copies the caption style", () => {
    const item = { ...newCaptionItem({ start: 0, duration: 100 }), id: "cc" };
    const next = addItem(frozen(), { trackId: "cc1", item, placement: "new-track" }, seqIds("t"));
    expect(next.tracks[4].captionStyle).toEqual(next.tracks[3].captionStyle);
  });

  it("without trackId picks the topmost compatible track or creates one", () => {
    const p = frozen();
    expect(findItem(addItem(p, { item: newTextItem({ text: "a", start: 5000, duration: 100 }) }, seqIds()), "id-1")?.track.id).toBe("t1");
    const shape = addItem(p, { item: newShapeItem({ duration: 100 }) }, seqIds());
    expect(shape.tracks[4]).toMatchObject({ id: "id-2", kind: "overlay" });
    expect(findItem(shape, "id-1")?.track.id).toBe("id-2");
    const audio = addItem(p, { item: newMediaItem({ assetId: "aud", start: 9000, duration: 100 }) }, seqIds());
    expect(findItem(audio, "id-1")?.track.id).toBe("au1");
  });

  it("rejects incompatible, locked, unknown or duplicate targets", () => {
    const p = frozen();
    expectCode(() => addItem(p, { trackId: "t1", item: media("m", 9000, 100) }), "INCOMPATIBLE");
    expectCode(() => addItem(p, { trackId: "nope", item: media("m", 9000, 100) }), "NOT_FOUND");
    expectCode(() => addItem(p, { trackId: "v1", item: media("c1", 9000, 100) }), "INVALID_ARGUMENT", "already in use");
    expectCode(() => addItem(p, { item: newMediaItem({ assetId: "zzz", duration: 100 }) }), "NOT_FOUND");
    const locked = { ...p, tracks: p.tracks.map((t, i) => (i === 0 ? { ...t, locked: true } : t)) };
    expectCode(() => addItem(locked, { trackId: "v1", item: media("m", 9000, 100) }), "LOCKED");
  });

  it("rejects schema-invalid drafts with a field message", () => {
    expectCode(() => addItem(frozen(), { trackId: "v1", item: { ...media("m", 9000, 100), speed: 9 } as never }), "INVALID_ARGUMENT", "speed");
    expectCode(() => addItem(frozen(), { trackId: "v1", item: media("m", 9000, 2000, { trimStart: 9000 }) }), "INVALID_PROJECT", "only 10000 ms");
  });
});

describe("updateItem", () => {
  it("shallow-merges and can clear optional fields", () => {
    const p = frozen();
    const withKey = updateItem(p, { itemId: "c1", patch: { opacity: 0.5, chromaKey: { color: "#00ff00", similarity: 0.4, smoothness: 0.1 } } });
    const c1 = findItem(withKey, "c1")?.item as MediaItem;
    expect(c1.opacity).toBe(0.5);
    expect(c1.chromaKey).toBeDefined();
    const cleared = updateItem(withKey, { itemId: "c1", patch: { chromaKey: undefined } });
    expect("chromaKey" in (findItem(cleared, "c1")?.item as object)).toBe(false);
  });

  it("re-validates overlap, schema and immutable fields", () => {
    const p = frozen();
    expectCode(() => updateItem(p, { itemId: "c1", patch: { duration: 4500 } }), "OVERLAP");
    expectCode(() => updateItem(p, { itemId: "c1", patch: { volume: 3 } }), "INVALID_ARGUMENT", "volume");
    expectCode(() => updateItem(p, { itemId: "c1", patch: { id: "zz" } as never }), "INVALID_ARGUMENT", "cannot be changed");
    expectCode(() => updateItem(p, { itemId: "c1", patch: { text: "x" } as never }), "INVALID_ARGUMENT", "text");
    expectCode(() => updateItem(p, { itemId: "c1", patch: { assetId: "aud" } }), "INCOMPATIBLE");
    expectCode(() => updateItem(p, { itemId: "missing", patch: {} }), "NOT_FOUND");
  });
});

describe("moveItem", () => {
  it("moves within a track and keeps order", () => {
    const next = moveItem(frozen(), { itemId: "c1", start: 6000 });
    expect(ids(next, 0)).toEqual([["c2", 4000, 2000], ["c1", 6000, 4000]]);
  });

  it("moves caption words with the item", () => {
    const next = moveItem(frozen(), { itemId: "cap1", start: 3000 });
    const cap = findItem(next, "cap1")?.item as CaptionItem;
    expect(cap.words.map((w) => [w.startMs, w.endMs, w.timestampMs])).toEqual([[3100, 3500, 3300], [3600, 4500, 4050]]);
  });

  it("moves to another compatible track", () => {
    const p = addItem(frozen(), { item: newShapeItem({ duration: 100 }) }, seqIds("o"));
    const next = moveItem(p, { itemId: "x1", start: 500, trackId: "o-2" });
    expect(next.tracks[1].items).toEqual([]);
    expect(findItem(next, "x1")?.track.id).toBe("o-2");
  });

  it("rejects overlap, incompatible tracks, locked tracks and bad starts", () => {
    const p = frozen();
    expectCode(() => moveItem(p, { itemId: "c1", start: 3000 }), "OVERLAP");
    expectCode(() => moveItem(p, { itemId: "c1", start: 9000, trackId: "t1" }), "INCOMPATIBLE");
    expectCode(() => moveItem(p, { itemId: "c1", start: -5 }), "INVALID_ARGUMENT");
    expectCode(() => moveItem(p, { itemId: "c1", start: 1.5 }), "INVALID_ARGUMENT");
    const locked = { ...p, tracks: p.tracks.map((t, i) => (i === 1 ? { ...t, locked: true } : t)) };
    expectCode(() => moveItem(locked, { itemId: "x1", start: 5000 }), "LOCKED");
  });
});

describe("deleteItems", () => {
  it("deletes across tracks without ripple", () => {
    const next = deleteItems(frozen(), { ids: ["c1", "x1"] });
    expect(ids(next, 0)).toEqual([["c2", 4000, 2000]]);
    expect(next.tracks[1].items).toEqual([]);
  });

  it("ripples later items on the same track only", () => {
    const p = addItem(frozen(), { trackId: "v1", item: media("c3", 7000, 1000) });
    const next = deleteItems(p, { ids: ["c1"], ripple: true });
    expect(ids(next, 0)).toEqual([["c2", 0, 2000], ["c3", 3000, 1000]]);
    expect(ids(next, 1)).toEqual([["x1", 1000, 3000]]);
    const two = deleteItems(p, { ids: ["c1", "c2", "c1"], ripple: true });
    expect(ids(two, 0)).toEqual([["c3", 1000, 1000]]);
  });

  it("ripples caption words", () => {
    const p = addItem(frozen(), { trackId: "cc1", item: { ...newCaptionItem({ start: 3000, duration: 500, words: [word("x", 3100, 3200)] }), id: "cap2" } });
    const next = deleteItems(p, { ids: ["cap1"], ripple: true });
    expect((findItem(next, "cap2")?.item as CaptionItem).words[0]).toMatchObject({ startMs: 1100, endMs: 1200 });
  });

  it("returns the same project for no-op deletes and moves", () => {
    const p = frozen();
    expect(deleteItems(p, { ids: [] })).toBe(p);
    expect(moveItem(p, { itemId: "c1", start: 0 })).toBe(p);
  });

  it("throws for unknown ids or locked tracks", () => {
    expectCode(() => deleteItems(frozen(), { ids: ["zzz"] }), "NOT_FOUND");
    const p = frozen();
    const locked = { ...p, tracks: p.tracks.map((t, i) => (i === 0 ? { ...t, locked: true } : t)) };
    expectCode(() => deleteItems(locked, { ids: ["c1"] }), "LOCKED");
  });
});

describe("duplicateItem", () => {
  it("places the copy right after, or in the next free gap", () => {
    const p = frozen();
    const next = duplicateItem(p, { itemId: "c2" }, seqIds());
    expect(ids(next, 0)).toEqual([["c1", 0, 4000], ["c2", 4000, 2000], ["id-1", 6000, 2000]]);
    const afterC1 = duplicateItem(p, { itemId: "c1" }, seqIds());
    expect(findItem(afterC1, "id-1")?.item.start).toBe(6000);
  });

  it("honours an explicit start and track, and shifts caption words", () => {
    const p = frozen();
    const text2 = duplicateItem(p, { itemId: "x1", start: 5000 }, seqIds());
    expect(findItem(text2, "id-1")?.item).toMatchObject({ start: 5000, duration: 3000, text: "Title" });
    expectCode(() => duplicateItem(p, { itemId: "x1", start: 2000 }, seqIds()), "OVERLAP");
    const cap = duplicateItem(p, { itemId: "cap1" }, seqIds());
    expect((findItem(cap, "id-1")?.item as CaptionItem).words[0].startMs).toBe(2100);
  });
});

describe("text helper", () => {
  it("fixture text is valid", () => {
    expect(text("t", 0, 1).type).toBe("text");
  });
});
