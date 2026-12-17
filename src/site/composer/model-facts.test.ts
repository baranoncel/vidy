import { describe, expect, it } from "vitest";
import { getFalTool } from "@/lib/tools/fal-tools";
import { DOCUMENTED_PRICES } from "../../../scripts/lib/documented-prices";
import { costTiers, modelFacts, modelMaker, resolutionLabel } from "./model-facts";

const video = getFalTool("text-to-video")!;
const image = getFalTool("ai-image-generator")!;
const prices = Object.entries(DOCUMENTED_PRICES).map(([slug, d]) => ({ slug, unit: d.unit, unitPriceUsd: d.unitPriceUsd }));

describe("modelMaker", () => {
  it("names the company behind fal-hosted and direct slugs", () => {
    expect(modelMaker("fal-ai/veo3.1/fast")).toBe("Google");
    expect(modelMaker("fal-ai/nano-banana-pro")).toBe("Google");
    expect(modelMaker("fal-ai/minimax/hailuo-2.3/pro/text-to-video")).toBe("MiniMax");
    expect(modelMaker("kling/v4/text-to-video")).toBe("Kuaishou");
    expect(modelMaker("blackforestlabs/flux-3.1/text-to-image")).toBe("Black Forest Labs");
  });
  it("gives every listed model a known maker, not a raw slug segment", () => {
    for (const m of [...video.models, ...image.models]) expect(modelMaker(m.slug), m.slug).not.toMatch(/^Fal-ai$/);
  });
});

describe("resolutionLabel", () => {
  it("reads pixel heights and K sizes the same way", () => {
    expect(resolutionLabel("2160p")).toBe("4K");
    expect(resolutionLabel("4k")).toBe("4K");
    expect(resolutionLabel("1440p")).toBe("2K");
    expect(resolutionLabel("1080P")).toBe("1080p");
  });
});

describe("modelFacts", () => {
  it("reads sound, top size and longest clip from the model contract", () => {
    const veo = modelFacts(video.models.find((m) => m.slug === "fal-ai/veo3.1")!);
    expect(veo).toEqual({ maker: "Google", sound: true, maxResolution: "4K", maxSeconds: 8 });
    const luma = modelFacts(video.models.find((m) => m.slug.startsWith("luma/"))!);
    expect(luma.sound).toBe(false);
    expect(luma.maxSeconds).toBe(10);
  });
  it("only claims sound where the model has a sound switch or its note says so", () => {
    for (const m of video.models) {
      const hasSwitch = m.fields.some((f) => f.kind === "toggle" && f.name === "audio");
      if (modelFacts(m).sound && !hasSwitch) expect(m.note, m.slug).toMatch(/sound|audio/i);
    }
  });
});

describe("costTiers", () => {
  it("spreads priced models over four tiers, cheapest first", () => {
    const tiers = costTiers(video.models, prices);
    expect(tiers.size).toBeGreaterThan(8);
    expect(new Set(tiers.values())).toEqual(new Set([1, 2, 3, 4]));
  });
  it("leaves out models without a price", () => {
    expect(costTiers(video.models, []).size).toBe(0);
  });
});
