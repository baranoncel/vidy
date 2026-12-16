import { describe, expect, it } from "vitest";
import { deepFreeze, fixture, media, seqIds, text, track } from "./__fixtures__/fixtures";
import { addItem, CommandError, deleteItems, findItem, setSpeed, splitItem, trimItem, updateItem } from "./commands";
import { newMediaItem, newShapeItem } from "./factory";
import type { CaptionItem, Item, MediaItem, Project, TextItem } from "./schema";

const frozen = () => deepFreeze(fixture());
const get = (p: Project, id: string) => findItem(p, id)?.item as Item;
const clip = (p: Project, id: string) => get(p, id) as MediaItem;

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

describe("trimItem", () => {
  it("trimming a 1x clip start moves trimStart by the delta", () => {
    const next = trimItem(frozen(), { itemId: "c1", edge: "start", to: 500 });
    expect(clip(next, "c1")).toMatchObject({ start: 500, duration: 3500, trimStart: 1500 });
  });

  it("trimming a 2x clip start moves trimStart by delta * speed", () => {
    const next = trimItem(frozen(), { itemId: "c2", edge: "start", to: 5000 });
    expect(clip(next, "c2")).toMatchObject({ start: 5000, duration: 1000, trimStart: 2000 });
  });

  it("extends a start edge back into available source", () => {
    const p = deleteItems(frozen(), { ids: ["c1"] });
    const shifted = updateItem(p, { itemId: "c2", patch: { trimStart: 1000 } });
    const next = trimItem(shifted, { itemId: "c2", edge: "start", to: 3600 });
    expect(clip(next, "c2")).toMatchObject({ start: 3600, duration: 2400, trimStart: 200 });
  });

  it("start trims are reversible at fractional speed", () => {
    const p: Project = { ...frozen(), tracks: [track("video", "v", [media("m", 100, 1000, { speed: 1.5 })])] };
    const once = trimItem(p, { itemId: "m", edge: "start", to: 101 });
    expect(clip(once, "m").trimStart).toBe(1);
    expect(clip(trimItem(once, { itemId: "m", edge: "start", to: 100 }), "m")).toMatchObject({ start: 100, trimStart: 0 });
  });

  it("throws when the start would go before source 0", () => {
    const p = deleteItems(frozen(), { ids: ["c1"] });
    expectCode(() => trimItem(p, { itemId: "c2", edge: "start", to: 3000 }), "OUT_OF_RANGE", "before the beginning");
  });

  it("extends the end up to exactly the source end and no further", () => {
    const ok = trimItem(frozen(), { itemId: "c2", edge: "end", to: 9000 });
    expect(clip(ok, "c2")).toMatchObject({ duration: 5000, trimStart: 0 });
    expectCode(() => trimItem(frozen(), { itemId: "c2", edge: "end", to: 9001 }), "OUT_OF_RANGE", "past the end");
  });

  it("rejects inverted edges, overlap and locked tracks", () => {
    const p = frozen();
    expectCode(() => trimItem(p, { itemId: "c1", edge: "start", to: 4000 }), "INVALID_ARGUMENT");
    expectCode(() => trimItem(p, { itemId: "c2", edge: "end", to: 4000 }), "INVALID_ARGUMENT");
    expectCode(() => trimItem(p, { itemId: "c1", edge: "end", to: 4500 }), "OVERLAP");
    expectCode(() => trimItem(p, { itemId: "c1", edge: "end", to: -1 }), "INVALID_ARGUMENT");
    const locked = { ...p, tracks: p.tracks.map((t, i) => (i === 0 ? { ...t, locked: true } : t)) };
    expectCode(() => trimItem(locked, { itemId: "c1", edge: "end", to: 3000 }), "LOCKED");
  });

  it("images have no source bounds", () => {
    const p = addItem(frozen(), { trackId: "v1", item: { ...newMediaItem({ assetId: "img", start: 7000, duration: 500 }), id: "im" } });
    const next = trimItem(p, { itemId: "im", edge: "end", to: 60_000 });
    expect(clip(next, "im")).toMatchObject({ duration: 53_000, trimStart: 0 });
    expect(clip(trimItem(p, { itemId: "im", edge: "start", to: 6500 }), "im")).toMatchObject({ start: 6500, trimStart: 0 });
  });

  it("drops caption words whose midpoint leaves the item and clamps the rest", () => {
    const cut = get(trimItem(frozen(), { itemId: "cap1", edge: "end", to: 1000 }), "cap1") as CaptionItem;
    expect(cut.words.map((w) => w.text)).toEqual(["hi"]);
    const clamped = get(trimItem(frozen(), { itemId: "cap1", edge: "end", to: 1200 }), "cap1") as CaptionItem;
    expect(clamped.words[1]).toMatchObject({ text: "there", startMs: 600, endMs: 1200, timestampMs: 1050 });
  });
});

describe("splitItem", () => {
  it("splits a 2x clip with correct trimStart on both halves", () => {
    const p = frozen();
    const next = splitItem(p, { itemId: "c2", at: 5000 }, seqIds());
    expect(clip(next, "c2")).toMatchObject({ start: 4000, duration: 1000, trimStart: 0 });
    expect(clip(next, "id-1")).toMatchObject({ start: 5000, duration: 1000, trimStart: 2000, speed: 2 });
    expect(next.tracks[0].items.map((i) => i.id)).toEqual(["c1", "c2", "id-1"]);
    expect(p.tracks[0].items).toHaveLength(2);
  });

  it("floors fractional source offsets at non-integer speeds", () => {
    const p: Project = { ...frozen(), tracks: [track("video", "v", [media("m", 0, 3000, { speed: 1.5 })])] };
    const next = splitItem(p, { itemId: "m", at: 333 }, seqIds());
    expect(clip(next, "id-1").trimStart).toBe(499);
  });

  it("throws at or outside the item boundaries", () => {
    const p = frozen();
    for (const at of [4000, 6000, 3000, 7000, 4500.5]) {
      expectCode(() => splitItem(p, { itemId: "c2", at }), "INVALID_ARGUMENT", "strictly inside");
    }
  });

  it("keeps fades and transitions on the outer edges only", () => {
    const p = updateItem(frozen(), {
      itemId: "c1",
      patch: { fadeInMs: 300, fadeOutMs: 400, transitionIn: { kind: "fade", durationMs: 500 } },
    });
    const next = splitItem(p, { itemId: "c1", at: 2000 }, seqIds());
    expect(clip(next, "c1")).toMatchObject({ fadeInMs: 300, fadeOutMs: 0, transitionIn: { kind: "fade" } });
    const right = clip(next, "id-1");
    expect(right).toMatchObject({ fadeInMs: 0, fadeOutMs: 400, trimStart: 3000 });
    expect(right.transitionIn).toBeUndefined();
  });

  it("splits text and keeps in/out animations on their own sides", () => {
    const p = updateItem(frozen(), { itemId: "x1", patch: { animationIn: "pop", animationOut: "fade" } });
    const next = splitItem(p, { itemId: "x1", at: 2000 }, seqIds());
    const left = get(next, "x1") as TextItem;
    const right = get(next, "id-1") as TextItem;
    expect([left.start, left.duration, left.animationIn, left.animationOut]).toEqual([1000, 1000, "pop", undefined]);
    expect([right.start, right.duration, right.animationIn, right.animationOut]).toEqual([2000, 2000, undefined, "fade"]);
    expect("animationOut" in left).toBe(false);
  });

  it("splits shapes", () => {
    const p = addItem(frozen(), { item: { ...newShapeItem({ start: 0, duration: 1000 }), id: "s" } }, seqIds("t"));
    const next = splitItem(p, { itemId: "s", at: 250 }, seqIds());
    expect([get(next, "s").duration, get(next, "id-1").start]).toEqual([250, 250]);
  });

  it("splits captions by word", () => {
    const between = splitItem(frozen(), { itemId: "cap1", at: 550 }, seqIds());
    expect((get(between, "cap1") as CaptionItem).words.map((w) => w.text)).toEqual(["hi"]);
    expect((get(between, "id-1") as CaptionItem).words.map((w) => w.text)).toEqual(["there"]);
    const inside = splitItem(frozen(), { itemId: "cap1", at: 1000 }, seqIds());
    expect((get(inside, "cap1") as CaptionItem).words.map((w) => w.text)).toEqual(["hi"]);
    expect((get(inside, "id-1") as CaptionItem).words[0]).toMatchObject({ text: "there", startMs: 1000, endMs: 1500 });
  });

  it("rejects an id factory that collides", () => {
    expectCode(() => splitItem(frozen(), { itemId: "c1", at: 100 }, () => "c2"), "INVALID_ARGUMENT", "already in use");
  });
});

describe("setSpeed", () => {
  it("keeps start and source span, rescaling duration", () => {
    expect(clip(setSpeed(frozen(), { itemId: "c1", speed: 2 }), "c1")).toMatchObject({ start: 0, duration: 2000, speed: 2 });
    expect(clip(setSpeed(frozen(), { itemId: "c1", speed: 3 }), "c1")).toMatchObject({ duration: 1333 });
    expect(clip(setSpeed(frozen(), { itemId: "c2", speed: 1 }), "c2")).toMatchObject({ start: 4000, duration: 4000 });
  });

  it("throws when growing into a neighbour unless rippling", () => {
    const p = addItem(frozen(), { trackId: "v1", item: media("c3", 7000, 1000, { trimStart: 5000 }) });
    expectCode(() => setSpeed(p, { itemId: "c2", speed: 1 }), "OVERLAP");
    const next = setSpeed(p, { itemId: "c2", speed: 1, ripple: true });
    expect(get(next, "c3").start).toBe(9000);
    expect(get(next, "x1").start).toBe(1000);
  });

  it("ripples later items left when shrinking", () => {
    const next = setSpeed(frozen(), { itemId: "c1", speed: 2, ripple: true });
    expect(get(next, "c2").start).toBe(2000);
  });

  it("rejects non-media items and out-of-range speeds", () => {
    expectCode(() => setSpeed(frozen(), { itemId: "x1", speed: 2 }), "INCOMPATIBLE");
    expectCode(() => setSpeed(frozen(), { itemId: "c1", speed: 0.1 }), "INVALID_ARGUMENT");
    expectCode(() => setSpeed(frozen(), { itemId: "c1", speed: Number.NaN }), "INVALID_ARGUMENT");
  });

  it("speed round trips lose at most a frame once and never grow into a flush neighbour", () => {
    let p: Project = { ...frozen(), tracks: [track("video", "v", [media("m", 0, 1001), media("n", 1001, 500)])] };
    const lengths: number[] = [];
    for (const speed of [3, 1, 3, 1, 3, 1]) {
      p = setSpeed(p, { itemId: "m", speed });
      lengths.push(clip(p, "m").duration);
    }
    expect(lengths).toEqual([333, 999, 333, 999, 333, 999]);
    const nearEnd: Project = { ...frozen(), tracks: [track("video", "v", [media("m", 0, 999, { trimStart: 9001 })])] };
    expect(clip(setSpeed(nearEnd, { itemId: "m", speed: 2 }), "m").duration).toBe(499);
  });

  it("reports OUT_OF_RANGE when even 1 ms would pass the source end", () => {
    const p: Project = { ...frozen(), tracks: [track("video", "v", [media("m", 0, 1, { trimStart: 9999 })])] };
    expectCode(() => setSpeed(p, { itemId: "m", speed: 4 }), "OUT_OF_RANGE");
  });

  it("text fixture helper stays valid", () => {
    expect(text("t", 0, 10).duration).toBe(10);
  });
});
