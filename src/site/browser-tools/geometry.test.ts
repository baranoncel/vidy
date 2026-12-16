import { describe, expect, it } from "vitest";
import { centerCrop, even, fitShortSide, rotatedSize, scaledToWidth } from "./geometry";

describe("even", () => {
  it("rounds down to an even number, never below 2", () => {
    expect(even(607.5)).toBe(606);
    expect(even(720)).toBe(720);
    expect(even(1)).toBe(2);
  });
});

describe("centerCrop", () => {
  const landscape = { width: 1280, height: 720 };
  const portrait = { width: 720, height: 1280 };

  it("crops a landscape frame to vertical 9:16 from the center", () => {
    expect(centerCrop(landscape, "9:16")).toEqual({ left: 438, top: 0, width: 404, height: 720 });
  });

  it("crops a landscape frame to a square", () => {
    expect(centerCrop(landscape, "1:1")).toEqual({ left: 280, top: 0, width: 720, height: 720 });
  });

  it("crops a portrait frame to 16:9 from the vertical center", () => {
    expect(centerCrop(portrait, "16:9")).toEqual({ left: 0, top: 438, width: 720, height: 404 });
  });

  it("crops to 4:5 and keeps the result inside the frame", () => {
    const r = centerCrop({ width: 1920, height: 1080 }, "4:5");
    expect(r).toEqual({ left: 528, top: 0, width: 864, height: 1080 });
    expect(r.left + r.width).toBeLessThanOrEqual(1920);
  });

  it("keeps the whole frame when it already has the shape", () => {
    expect(centerCrop({ width: 1920, height: 1080 }, "16:9")).toEqual({ left: 0, top: 0, width: 1920, height: 1080 });
  });
});

describe("fitShortSide", () => {
  it("scales down so the short side matches", () => {
    expect(fitShortSide({ width: 1920, height: 1080 }, 720)).toEqual({ width: 1280, height: 720 });
    expect(fitShortSide({ width: 1080, height: 1920 }, 480)).toEqual({ width: 480, height: 852 });
  });

  it("never scales up, and 0 keeps the size", () => {
    expect(fitShortSide({ width: 1280, height: 720 }, 1080)).toEqual({ width: 1280, height: 720 });
    expect(fitShortSide({ width: 1281, height: 721 }, 0)).toEqual({ width: 1280, height: 720 });
  });
});

describe("rotatedSize", () => {
  it("swaps width and height for quarter turns only", () => {
    expect(rotatedSize({ width: 1280, height: 720 }, 90)).toEqual({ width: 720, height: 1280 });
    expect(rotatedSize({ width: 1280, height: 720 }, 270)).toEqual({ width: 720, height: 1280 });
    expect(rotatedSize({ width: 1280, height: 720 }, 180)).toEqual({ width: 1280, height: 720 });
  });
});

describe("scaledToWidth", () => {
  it("keeps the aspect ratio", () => {
    expect(scaledToWidth({ width: 1280, height: 720 }, 480)).toEqual({ width: 480, height: 270 });
  });

  it("never upscales a small video", () => {
    expect(scaledToWidth({ width: 320, height: 240 }, 640)).toEqual({ width: 320, height: 240 });
  });
});
