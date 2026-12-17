import { describe, expect, it } from "vitest";
import { AD_GROUPS, adDuration, adPrompt } from "./ad";
import { BUILDER_PRESETS } from "./presets";
import { defaultChoice } from "./types";

describe("adPrompt", () => {
  it("names the product and asks to keep it unchanged", () => {
    const p = adPrompt({ ...defaultChoice(AD_GROUPS), product: "sneaker", style: "turntable" });
    expect(p).toMatch(/^Product video ad for the sneaker in the image\./);
    expect(p).toContain("The sneaker rotates slowly on a turntable");
    expect(p).toContain("Keep the product's exact shape, colors, label and logo unchanged.");
    expect(p).not.toContain("{p}");
    expect(p).toContain("rotates slowly on a turntable while the camera orbits around it, in a bright seamless studio");
  });

  it("reads the length as the form's duration value", () => {
    expect(adDuration({ length: "10" })).toBe("10");
    expect(adDuration({ length: "99" })).toBe("5");
  });
});

describe("builder presets", () => {
  for (const [id, preset] of Object.entries(BUILDER_PRESETS)) {
    it(`${id}: links into the app tool with the composed prompt`, () => {
      const choice = defaultChoice(preset.groups);
      const url = new URL(preset.href(choice), "https://vidy.ai");
      expect(url.pathname).toMatch(/^\/app\/tools\/[a-z-]+$/);
      expect(url.searchParams.get("prompt")).toBe(preset.prompt(choice));
      expect(url.searchParams.get("model")).toBeTruthy();
    });

    it(`${id}: has unique group ids and option values`, () => {
      expect(new Set(preset.groups.map((g) => g.id)).size).toBe(preset.groups.length);
      for (const g of preset.groups) expect(new Set(g.options.map((o) => o.value)).size).toBe(g.options.length);
    });
  }
});

describe("builder links prefill the real tool", async () => {
  const { prefillFromQuery } = await import("@/lib/tools/prefill");
  const { FAL_TOOLS } = await import("@/lib/tools/fal-tools");
  for (const [id, preset] of Object.entries(BUILDER_PRESETS)) {
    it(`${id}: every query value is accepted, none falls back`, () => {
      const url = new URL(preset.href(defaultChoice(preset.groups)), "https://vidy.ai");
      const tool = FAL_TOOLS[url.pathname.split("/").pop()!];
      const query = Object.fromEntries(url.searchParams);
      const { model, values } = prefillFromQuery(tool, query);
      expect(model).toBe(query.model);
      for (const [k, v] of Object.entries(query)) if (k !== "model") expect(String(values[k])).toBe(v);
    });
  }
});
