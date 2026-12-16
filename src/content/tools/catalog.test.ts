import { describe, expect, it } from "vitest";
import { FAL_TOOLS } from "@/lib/tools/fal-tools";
import { ALL_TOOLS } from "./index";

const EMOJI = /\p{Extended_Pictographic}/u;

describe("tool catalog", () => {
  it("has unique slugs, titles and descriptions", () => {
    for (const key of ["slug", "title", "description", "h1"] as const) {
      const values = ALL_TOOLS.map((t) => t[key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it.each(ALL_TOOLS)("$slug meets the SEO length rules", (t) => {
    expect(`${t.title} | Vidy`.length, "title").toBeLessThanOrEqual(65);
    expect(t.description.length, "description").toBeGreaterThanOrEqual(110);
    expect(t.description.length, "description").toBeLessThanOrEqual(160);
    expect(t.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(t.faq.length).toBeGreaterThanOrEqual(3);
    expect(t.highlights.length).toBeGreaterThanOrEqual(3);
  });

  it.each(ALL_TOOLS)("$slug points at a runner and related tools that exist", (t) => {
    if (t.runner.kind === "fal") expect(FAL_TOOLS[t.runner.toolId], t.runner.toolId).toBeDefined();
    for (const r of t.related) expect(ALL_TOOLS.some((o) => o.slug === r), r).toBe(true);
    expect(t.related).not.toContain(t.slug);
  });

  it("contains no emoji in any copy", () => {
    expect(JSON.stringify(ALL_TOOLS)).not.toMatch(EMOJI);
  });
});
