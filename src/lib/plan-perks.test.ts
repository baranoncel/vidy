import { describe, expect, it } from "vitest";
import { exportPerks, exportPolicy, exportScale, resolutionLabel, scaledSize } from "./plan-perks";
import { PLANS } from "./plans";

describe("export policy by plan", () => {
  it("keeps the watermark and caps Free at 720p and 10 minutes", () => {
    expect(exportPolicy(PLANS.free)).toEqual({ maxShortSide: 720, watermark: true, maxMinutes: 10 });
  });

  it("removes the watermark on every paid plan", () => {
    for (const id of ["starter", "creator", "studio"] as const) expect(exportPolicy(PLANS[id]).watermark).toBe(false);
  });

  it("describes only the limits it enforces", () => {
    expect(exportPerks(PLANS.free)).toEqual(["Exports carry a small Vidy watermark", "Export up to 720p", "Videos up to 10 minutes long"]);
    expect(exportPerks(PLANS.creator)).toEqual(["No watermark on exports", "Export up to 4K", "Videos up to 120 minutes long"]);
  });
});

describe("export sizes", () => {
  it("labels short sides", () => {
    expect(resolutionLabel(720)).toBe("720p");
    expect(resolutionLabel(1080)).toBe("1080p");
    expect(resolutionLabel(2160)).toBe("4K");
  });

  it("scales a vertical 1080p project down to 720p on its short side", () => {
    const project = { width: 1080, height: 1920 };
    const scale = exportScale(project, 720);
    expect(scaledSize(project, scale)).toEqual({ width: 720, height: 1280 });
  });

  it("scales a landscape 1080p project up to 4K", () => {
    const project = { width: 1920, height: 1080 };
    expect(scaledSize(project, exportScale(project, 2160))).toEqual({ width: 3840, height: 2160 });
  });

  it("keeps sizes even, which H.264 needs", () => {
    const project = { width: 1080, height: 1350 };
    const out = scaledSize(project, exportScale(project, 720));
    expect(out.width % 2).toBe(0);
    expect(out.height % 2).toBe(0);
    expect(out).toEqual({ width: 720, height: 900 });
  });
});
