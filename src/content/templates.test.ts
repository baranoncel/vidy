import { describe, expect, it } from "vitest";
import { LIVE_TOOLS } from "./tools";
import { showcaseModelLabel } from "./showcase";
import { TEMPLATES, TEMPLATE_USES, getTemplate, previewedTemplates, templateHref, templateInputs, templatePreview, templateTitle, templatesForTool } from "./templates";

describe("templates", () => {
  it("has unique slugs and previews", () => {
    expect(new Set(TEMPLATES.map((t) => t.slug)).size).toBe(TEMPLATES.length);
    expect(new Set(TEMPLATES.map((t) => t.preview)).size).toBe(TEMPLATES.length);
  });

  it("only lists templates whose preview was really made", () => {
    expect(previewedTemplates()).toEqual(TEMPLATES);
  });

  it.each(TEMPLATES.map((t) => [t.slug, t] as const))("%s has valid copy and a live tool", (_slug, t) => {
    expect(t.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(t.description.length).toBeGreaterThanOrEqual(110);
    expect(t.description.length).toBeLessThanOrEqual(160);
    expect(`${templateTitle(t)} | Vidy`.length).toBeLessThanOrEqual(65);
    expect(t.tips.length).toBeGreaterThanOrEqual(2);
    expect(t.uses.length).toBeGreaterThan(0);
    for (const use of t.uses) expect(TEMPLATE_USES[use]).toBeDefined();
    const preview = templatePreview(t);
    // The description must name the model that actually made the preview.
    expect(t.description).toContain(`Made with ${showcaseModelLabel(preview)}`);
    expect(LIVE_TOOLS.some((tool) => tool.slug === preview.toolSlug)).toBe(true);
  });

  it("starts image to video and edit templates from real input images", () => {
    for (const t of TEMPLATES) {
      const tool = templatePreview(t).toolId;
      const inputs = templateInputs(t);
      if (tool === "image-to-video" || tool === "ai-image-editor") expect(inputs.length, t.slug).toBeGreaterThan(0);
      for (const input of inputs) expect(input.kind, t.slug).toBe("image");
    }
  });

  it("opens the tool with the preview's model and prompt", () => {
    const t = TEMPLATES[0];
    const preview = templatePreview(t);
    const href = templateHref(t);
    const q = new URLSearchParams(href.split("?")[1]);
    expect(href.startsWith(`/app/tools/${preview.toolSlug}?`)).toBe(true);
    expect(q.get("model")).toBe(preview.model);
    expect(q.get("prompt")).toBe(preview.prompt);
  });

  it("groups by tool and finds by slug", () => {
    expect(templatesForTool("text-to-video").length).toBeGreaterThan(0);
    expect(getTemplate("studio-packshot")?.name).toBe("Studio packshot");
    expect(getTemplate("nope")).toBeNull();
  });
});
