import { describe, expect, it } from "vitest";
import { fixture, media } from "./__fixtures__/fixtures";
import type { MediaItem } from "./schema";
import {
  clipSourceRange,
  framesToMs,
  itemEnd,
  itemsAt,
  msToFrames,
  projectDurationMs,
  sourceToTimeline,
  timelineToSource,
} from "./time";

describe("frame conversion", () => {
  it("rounds to the nearest frame and back", () => {
    expect(msToFrames(1000, 30)).toBe(30);
    expect(msToFrames(16, 30)).toBe(0);
    expect(msToFrames(17, 30)).toBe(1);
    expect(framesToMs(1, 30)).toBe(33);
    expect(framesToMs(3, 24)).toBe(125);
  });
});

describe("project duration", () => {
  it("auto uses the last item end with a 1000 ms minimum", () => {
    expect(projectDurationMs(fixture())).toBe(8000);
    expect(projectDurationMs({ ...fixture(), tracks: [] })).toBe(1000);
  });

  it("fixed returns fixedMs", () => {
    expect(projectDurationMs({ ...fixture(), durationMode: { fixedMs: 2500 } })).toBe(2500);
  });
});

describe("itemsAt", () => {
  it("returns half-open hits ordered bottom track first", () => {
    const hits = itemsAt(fixture(), 4000).map((h) => [h.trackIndex, h.item.id]);
    expect(hits).toEqual([
      [0, "c2"],
      [2, "a1"],
    ]);
    expect(itemsAt(fixture(), 1000).map((h) => h.item.id)).toEqual(["c1", "x1", "a1", "cap1"]);
    expect(itemsAt(fixture(), 8000)).toEqual([]);
  });
});

describe("source/timeline mapping", () => {
  const clip = media("c", 2000, 3000, { trimStart: 1000, speed: 2 }) as MediaItem;

  it("accounts for trimStart and speed 2", () => {
    expect(itemEnd(clip)).toBe(5000);
    expect(clipSourceRange(clip)).toEqual({ startMs: 1000, endMs: 7000 });
    expect(timelineToSource(clip, 2000)).toBe(1000);
    expect(timelineToSource(clip, 3000)).toBe(3000);
    expect(timelineToSource(clip, 5000)).toBe(7000);
    expect(sourceToTimeline(clip, 1000)).toBe(2000);
    expect(sourceToTimeline(clip, 4000)).toBe(3500);
    expect(sourceToTimeline(clip, 7000)).toBe(5000);
  });

  it("is invertible", () => {
    for (const t of [2000, 2333, 4999]) expect(sourceToTimeline(clip, timelineToSource(clip, t))).toBeCloseTo(t);
  });
});
