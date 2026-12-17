import { describe, expect, it } from "vitest";
import { panelRects, spans, whiteProfiles } from "./split-grid";

/** A white-share profile: 1 inside the given [start, end] bands, 0 elsewhere. */
function profile(size: number, bands: [number, number][]): number[] {
  return Array.from({ length: size }, (_, i) => (bands.some(([a, b]) => i >= a && i <= b) ? 1 : 0));
}

describe("storyboard grid spans", () => {
  it("cuts at exact thirds when there are no gutters", () => {
    expect(spans(profile(300, []))).toEqual([
      [0, 100],
      [100, 200],
      [200, 300],
    ]);
  });

  it("cuts around gutters drawn off the exact third", () => {
    // Gutters at 95-104 and 206-213 on a 300 px side.
    expect(spans(profile(300, [[95, 104], [206, 213]]))).toEqual([
      [0, 95],
      [105, 206],
      [214, 300],
    ]);
  });

  it("skips a white frame around the whole sheet", () => {
    expect(spans(profile(300, [[0, 4], [98, 102], [198, 202], [295, 299]]))).toEqual([
      [5, 98],
      [103, 198],
      [203, 295],
    ]);
  });

  it("ignores white areas far from the thirds", () => {
    // A white sky at 40-60 is inside a panel, not a gutter.
    expect(spans(profile(300, [[40, 60], [99, 101], [199, 201]]))).toEqual([
      [0, 99],
      [102, 199],
      [202, 300],
    ]);
  });
});

describe("panel rectangles", () => {
  it("returns nine panels in reading order", () => {
    const rects = panelRects(profile(300, [[99, 101], [199, 201]]), profile(150, [[49, 50], [99, 100]]));
    expect(rects).toHaveLength(9);
    expect(rects[0]).toEqual({ x: 0, y: 0, width: 99, height: 49 });
    expect(rects[1].x).toBe(102);
    expect(rects[3].y).toBe(51);
    expect(rects[8]).toEqual({ x: 202, y: 101, width: 98, height: 49 });
  });
});

describe("white profiles", () => {
  it("measures the share of near-white pixels per column and row", () => {
    // 2 x 2 image: left column white, right column black.
    const data = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 250, 250, 250, 255, 10, 10, 10, 255]);
    expect(whiteProfiles(data, 2, 2)).toEqual({ columns: [1, 0], rows: [0.5, 0.5] });
  });
});
