import { describe, expect, it } from "vitest";
import { deepFreeze, fixture, media, seqIds, track } from "./__fixtures__/fixtures";
import {
  CommandError,
  cutSourceRanges,
  cutTimelineRanges,
  normalizeRanges,
  rippleTime,
  sourceRangesToTimeline,
  updateItem,
} from "./commands";
import type { CaptionItem, MediaItem, Project } from "./schema";
import { projectDurationMs } from "./time";

const frozen = () => deepFreeze(fixture());
const layout = (p: Project, trackIndex: number) =>
  p.tracks[trackIndex].items.map((i) => {
    const base = [i.id, i.start, i.duration];
    return i.type === "media" ? [...base, (i as MediaItem).trimStart] : base;
  });

describe("normalizeRanges", () => {
  it("rounds, clamps, sorts and merges overlapping or touching ranges", () => {
    expect(
      normalizeRanges([
        { startMs: 5000, endMs: 6000 },
        { startMs: -50, endMs: 100.4 },
        { startMs: 1000, endMs: 1500 },
        { startMs: 1400, endMs: 2000 },
        { startMs: 2000, endMs: 2500 },
        { startMs: -10, endMs: -5 },
      ]),
    ).toEqual([
      { startMs: 0, endMs: 100 },
      { startMs: 1000, endMs: 2500 },
      { startMs: 5000, endMs: 6000 },
    ]);
  });

  it("rejects empty or inverted ranges", () => {
    expect(() => normalizeRanges([{ startMs: 10, endMs: 10 }])).toThrow(CommandError);
    expect(() => normalizeRanges([{ startMs: 10, endMs: Number.NaN }])).toThrow(/end must be after start/);
  });

  it("rippleTime collapses cut spans", () => {
    const cuts = [{ startMs: 1000, endMs: 2000 }, { startMs: 3000, endMs: 3500 }];
    expect([0, 1000, 1500, 2000, 2500, 3200, 4000].map((t) => rippleTime(cuts, t))).toEqual([0, 1000, 1000, 1000, 1500, 2000, 2500]);
  });
});

describe("cutTimelineRanges", () => {
  it("cuts across every unlocked track and ripples left", () => {
    const p = frozen();
    const next = cutTimelineRanges(p, { ranges: [{ startMs: 1000, endMs: 2000 }] }, seqIds());
    expect(layout(next, 0)).toEqual([["c1", 0, 1000, 1000], ["id-1", 1000, 2000, 3000], ["c2", 3000, 2000, 0]]);
    expect(layout(next, 1)).toEqual([["x1", 1000, 2000]]);
    expect(layout(next, 2)).toEqual([["a1", 0, 1000, 0], ["id-2", 1000, 6000, 2000]]);
    const cap = next.tracks[3].items[0] as CaptionItem;
    expect([cap.start, cap.duration, cap.words.map((w) => w.text)]).toEqual([0, 1000, ["hi"]]);
    expect(projectDurationMs(next)).toBe(7000);
    expect(p.tracks[0].items).toHaveLength(2);
  });

  it("merges overlapping input ranges to the same result", () => {
    const merged = cutTimelineRanges(frozen(), { ranges: [{ startMs: 1000, endMs: 2000 }] }, seqIds());
    const split = cutTimelineRanges(
      frozen(),
      { ranges: [{ startMs: 1400, endMs: 2000 }, { startMs: 1000, endMs: 1500 }, { startMs: 1200, endMs: 1300 }] },
      seqIds(),
    );
    expect(split).toEqual(merged);
  });

  it("handles several ranges, removing fully covered items", () => {
    const next = cutTimelineRanges(frozen(), { ranges: [{ startMs: 500, endMs: 1000 }, { startMs: 3900, endMs: 6100 }] }, seqIds());
    expect(layout(next, 0)).toEqual([["c1", 0, 500, 1000], ["id-1", 500, 2900, 2000]]);
    expect(layout(next, 1)).toEqual([["x1", 500, 2900]]);
    expect(layout(next, 2)).toEqual([["a1", 0, 500, 0], ["id-2", 500, 2900, 1000], ["id-3", 3400, 1900, 6100]]);
  });

  it("drops inner fades and transitions on cut pieces", () => {
    const p = updateItem(frozen(), { itemId: "c1", patch: { fadeInMs: 200, fadeOutMs: 300, transitionIn: { kind: "zoom", durationMs: 400 } } });
    const next = cutTimelineRanges(p, { ranges: [{ startMs: 1000, endMs: 2000 }] }, seqIds());
    const [left, right] = next.tracks[0].items as MediaItem[];
    expect([left.fadeInMs, left.fadeOutMs, left.transitionIn?.kind]).toEqual([200, 0, "zoom"]);
    expect([right.fadeInMs, right.fadeOutMs, right.transitionIn]).toEqual([0, 300, undefined]);
  });

  it("rejects an id factory that collides", () => {
    expect(() => cutTimelineRanges(frozen(), { ranges: [{ startMs: 1000, endMs: 2000 }] }, () => "c2")).toThrow(/already in use/);
  });

  it("leaves locked tracks untouched", () => {
    const p = frozen();
    const locked = { ...p, tracks: p.tracks.map((t, i) => (i === 1 ? { ...t, locked: true } : t)) };
    const next = cutTimelineRanges(locked, { ranges: [{ startMs: 0, endMs: 1500 }] }, seqIds());
    expect(next.tracks[1]).toBe(locked.tracks[1]);
    expect(layout(next, 0)[0]).toEqual(["c1", 0, 2500, 2500]);
  });

  it("shrinks a fixed duration and returns the input for no ranges", () => {
    const p = { ...frozen(), durationMode: { fixedMs: 8000 } };
    const next = cutTimelineRanges(p, { ranges: [{ startMs: 7000, endMs: 9000 }] }, seqIds());
    expect(next.durationMode).toEqual({ fixedMs: 7000 });
    expect(cutTimelineRanges(p, { ranges: [] })).toBe(p);
  });
});

describe("cutSourceRanges", () => {
  it("maps a source range through a 1x clip and a 2x clip of the same asset", () => {
    const p = frozen();
    expect(sourceRangesToTimeline(p, "vid", [{ startMs: 2000, endMs: 3000 }])).toEqual([
      { startMs: 1000, endMs: 2000 },
      { startMs: 5000, endMs: 5500 },
    ]);
    const next = cutSourceRanges(p, { assetId: "vid", ranges: [{ startMs: 2000, endMs: 3000 }] }, seqIds());
    expect(layout(next, 0)).toEqual([
      ["c1", 0, 1000, 1000],
      ["id-1", 1000, 2000, 3000],
      ["c2", 3000, 1000, 0],
      ["id-2", 4000, 500, 3000],
    ]);
    expect(layout(next, 2)).toEqual([["a1", 0, 1000, 0], ["id-3", 1000, 3000, 2000], ["id-4", 4000, 2500, 5500]]);
  });

  it("cuts both clips when two tracks play the same source", () => {
    const p: Project = {
      ...frozen(),
      tracks: [
        track("video", "a", [media("m1", 0, 5000)]),
        track("video", "b", [media("m2", 10_000, 2000, { trimStart: 1000, speed: 2 })]),
      ],
    };
    const next = cutSourceRanges(p, { assetId: "vid", ranges: [{ startMs: 1000, endMs: 2000 }] }, seqIds());
    expect(sourceRangesToTimeline(p, "vid", [{ startMs: 1000, endMs: 2000 }])).toEqual([
      { startMs: 1000, endMs: 2000 },
      { startMs: 10_000, endMs: 10_500 },
    ]);
    expect(layout(next, 0)).toEqual([["m1", 0, 1000, 0], ["id-1", 1000, 3000, 2000]]);
    expect(layout(next, 1)).toEqual([["m2", 9000, 1500, 2000]]);
  });

  it("removes a filler word from the transcript via a 2x clip", () => {
    const next = cutSourceRanges(frozen(), { assetId: "vid", ranges: [{ startMs: 500, endMs: 700 }] }, seqIds());
    expect(layout(next, 0)).toEqual([["c1", 0, 4000, 1000], ["c2", 4000, 250, 0], ["id-1", 4250, 1650, 700]]);
  });

  it("returns the input when nothing plays the range and ignores locked tracks", () => {
    const p = frozen();
    expect(cutSourceRanges(p, { assetId: "vid", ranges: [{ startMs: 9000, endMs: 9500 }] })).toBe(p);
    const locked = { ...p, tracks: p.tracks.map((t) => ({ ...t, locked: true })) };
    expect(cutSourceRanges(locked, { assetId: "vid", ranges: [{ startMs: 2000, endMs: 3000 }] })).toBe(locked);
  });

  it("rejects unknown assets and inverted ranges", () => {
    expect(() => cutSourceRanges(frozen(), { assetId: "nope", ranges: [] })).toThrow(/not found/);
    expect(() => cutSourceRanges(frozen(), { assetId: "vid", ranges: [{ startMs: 5, endMs: 1 }] })).toThrow(/Invalid source range/);
  });
});
