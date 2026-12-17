import { describe, expect, it } from "vitest";
import { fillFallbacks, getFamily, promptField, promptMentions, resolveMode, supports, type GeneratorKind } from "@/lib/tools/generator";
import { linkGeneratorStart, templateGeneratorStart } from "./generator-start";
import { TEMPLATE_BRINGS } from "./template-catalog/brings";
import { getTemplate, TEMPLATES, templatePreview } from "./templates";

const kindOf = (toolId: string): GeneratorKind | null =>
  ["text-to-video", "image-to-video", "frames-to-video", "reference-to-video"].includes(toolId) ? "video" : ["ai-image-generator", "ai-image-editor"].includes(toolId) ? "image" : null;

describe("template starts", () => {
  it("sets up every generator template with a family that can run it", () => {
    for (const t of TEMPLATES) {
      const kind = kindOf(templatePreview(t).toolId);
      const start = templateGeneratorStart(t);
      if (!kind) {
        expect(start, t.slug).toBeNull();
        continue;
      }
      expect(start, t.slug).not.toBeNull();
      const family = getFamily(kind, start!.family)!;
      expect(family, t.slug).not.toBeNull();
      // With every slot filled the family has an endpoint for it.
      const inputs = { start: Boolean(start!.startSlot), end: Boolean(start!.endSlot), references: start!.refSlots.length };
      const filledMode = resolveMode(family, inputs);
      const optional = start!.refSlots.every((s) => s.fallback) && (!start!.startSlot || start!.startSlot.fallback);
      // Optional slots may need a model switch for pictures, but the template must run as shown without them.
      if (optional) expect(supports(family, "text"), t.slug).toBe(true);
      else expect(filledMode, t.slug).not.toBeNull();
    }
  });

  it("names every slot in its prompt, and fills back to a prompt with no @names", () => {
    for (const [slug, b] of Object.entries(TEMPLATE_BRINGS)) {
      expect(getTemplate(slug), slug).not.toBeNull();
      const mentions = promptMentions(b.prompt);
      for (const s of b.slots) expect(mentions, `${slug} @${s.name}`).toContain(s.name);
      for (const m of mentions) expect(b.slots.map((s) => s.name), `${slug} @${m}`).toContain(m);
      if (b.as === "start") expect(b.slots.length, slug).toBe(1);
      const filled = fillFallbacks(b.prompt, b.slots);
      expect(filled, slug).not.toMatch(/@[a-z]/);
      const t = getTemplate(slug)!;
      const start = templateGeneratorStart(t)!;
      const kind = kindOf(templatePreview(t).toolId)!;
      const text = getFamily(kind, start.family)!.members.find((m) => m.mode === "text")!;
      expect(filled.length, slug).toBeLessThanOrEqual(promptField(text.model)!.maxLength);
    }
  });

  it("fills fallbacks with the right case", () => {
    const slots = [
      { name: "creator", fallback: "A woman in her 20s" },
      { name: "product", fallback: "the green earbud case" },
    ];
    expect(fillFallbacks("@creator opens @product. @creator smiles, then holds @product up.", slots)).toBe(
      "A woman in her 20s opens the green earbud case. The creator smiles, then holds the product up.",
    );
    expect(fillFallbacks("Selfie video of @creator", slots)).toBe("Selfie video of a woman in her 20s");
  });

  it("opens the earbuds ad with a creator and a product to add", () => {
    const start = templateGeneratorStart(getTemplate("ugc-earbuds-unboxing-ad")!)!;
    expect(start.refSlots.map((s) => s.name).sort()).toEqual(["creator", "product"]);
    expect(start.refSlots.every((s) => s.fallback)).toBe(true);
  });
});

describe("link starts", () => {
  it("accepts any endpoint of a family and keeps only offered settings", () => {
    const start = linkGeneratorStart("video", { model: "kling/v4/image-to-video", prompt: "x", duration: "10", aspect: "bad" });
    expect(start.family).toBe("kling/v4/text-to-video");
    expect(start.prompt).toBe("x");
    expect(start.settings.duration).toBe("10");
    expect(start.settings.aspect).toBeUndefined();
  });

  it("falls back to the first family for unknown models", () => {
    expect(linkGeneratorStart("image", { model: "nope" }).family).toBe("blackforestlabs/flux-3.1/text-to-image");
  });
});
