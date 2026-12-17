import { describe, expect, it } from "vitest";
import { FAL_TOOLS, UNTESTED_TOOL_MODELS } from "../../src/lib/tools/fal-tools";
import { DOCUMENTED_PRICES } from "./documented-prices";

describe("documented prices", () => {
  it("only lists models a tool runs, so none goes stale unnoticed", () => {
    const toolSlugs = new Set([...Object.values(FAL_TOOLS).flatMap((t) => t.models.map((m) => m.slug)), ...UNTESTED_TOOL_MODELS.map((u) => u.model.slug)]);
    for (const slug of Object.keys(DOCUMENTED_PRICES)) expect(toolSlugs.has(slug), slug).toBe(true);
  });
});
