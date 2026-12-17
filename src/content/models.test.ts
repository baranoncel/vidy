import { describe, expect, it } from "vitest";
import { getModelPage, modelPages } from "./models";

describe("model pages", () => {
  it("has one page per family with a unique slug", () => {
    const pages = modelPages();
    expect(new Set(pages.map((m) => m.slug)).size).toBe(pages.length);
    for (const m of pages) expect(m.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("reads facts from the contracts", () => {
    const kling = getModelPage("kling-4-0")!;
    expect(kling.kind).toBe("video");
    expect(kling.inputs).toEqual(["Prompt", "Start frame", "End frame", "Up to 10 reference images"]);
    expect(kling.maker).toBe("Kuaishou");
    const nano = getModelPage("nano-banana")!;
    expect(nano.kind).toBe("image");
    expect(nano.sound).toBe(false);
  });

  it("only lists examples made with the family", () => {
    for (const m of modelPages()) {
      const slugs = new Set(m.family.members.map((x) => x.model.slug));
      for (const e of m.examples) expect(slugs.has(e.model), `${m.slug} ${e.id}`).toBe(true);
    }
  });
});
