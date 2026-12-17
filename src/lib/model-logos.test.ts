import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { modelLogo, modelMaker } from "./model-logos";
import { FAL_TOOLS } from "./tools/fal-tools";

/** Makers with no logo in the icon set; they show initials. */
const NO_LOGO = /^(mirelo-ai|sonilo|veed|mureka|fal-ai\/(birefnet|stable-audio-3))\//;

describe("modelLogo", () => {
  it("gives every model a logo file that exists in public/brands", () => {
    for (const tool of Object.values(FAL_TOOLS)) {
      for (const m of tool.models) {
        if (NO_LOGO.test(m.slug)) continue;
        const logo = modelLogo(m.slug);
        expect(logo, `${tool.id} ${m.slug}`).not.toBeNull();
        expect(existsSync(join(process.cwd(), "public", logo!)), logo!).toBe(true);
      }
    }
  });
  it("shows the model family's own mark where it has one", () => {
    expect(modelLogo("fal-ai/minimax/hailuo-2.3/pro/text-to-video")).toBe("/brands/hailuo.svg");
    expect(modelLogo("minimax/h3/text-to-video")).toBe("/brands/minimax.svg");
    expect(modelLogo("alibaba/qwen-image-3/text-to-image")).toBe("/brands/qwen.svg");
    expect(modelLogo("fal-ai/nano-banana-pro")).toBe("/brands/gemini.svg");
    expect(modelLogo("fal-ai/veo3.1")).toBe("/brands/google.svg");
  });
});

describe("modelMaker", () => {
  it("names a known maker for every model", () => {
    for (const tool of Object.values(FAL_TOOLS)) for (const m of tool.models) expect(modelMaker(m.slug), m.slug).not.toMatch(/^Fal-ai$/);
  });
});
