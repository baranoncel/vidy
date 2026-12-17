import { describe, expect, it } from "vitest";
import { acceptedInputKinds } from "./input-kinds";
import { LIVE_TOOLS } from "./tools";
import { showcaseModelLabel } from "./showcase";
import { TEMPLATE_CATEGORIES, getTemplateCategory } from "./template-categories";
import { TEMPLATES, TEMPLATE_USES, spreadAcrossCategories, templatesInCategory, getTemplate, previewedTemplates, templateHref, templateInputs, templatePreview, templateTitle, templatesForTool } from "./templates";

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

  it("starts image to video and edit templates from real inputs the tool accepts", () => {
    for (const t of TEMPLATES) {
      const tool = templatePreview(t).toolId;
      const inputs = templateInputs(t);
      if (tool === "image-to-video" || tool === "ai-image-editor") expect(inputs.length, t.slug).toBeGreaterThan(0);
      const accepts = acceptedInputKinds(tool, templatePreview(t).model);
      for (const input of inputs) expect(accepts.has(input.kind), `${t.slug}: ${input.id}`).toBe(true);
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

describe("template categories", () => {
  it("puts every template in a known category", () => {
    for (const t of TEMPLATES) expect(getTemplateCategory(t.category), t.slug).not.toBeNull();
  });

  it.each(TEMPLATE_CATEGORIES.map((c) => [c.id, c] as const))("%s has search-ready copy", (_id, c) => {
    expect(new Set(TEMPLATE_CATEGORIES.map((x) => x.id)).size).toBe(TEMPLATE_CATEGORIES.length);
    expect(`${c.title} | Vidy`.length).toBeLessThanOrEqual(65);
    expect(c.description.length).toBeGreaterThanOrEqual(110);
    expect(c.description.length).toBeLessThanOrEqual(160);
    expect(c.intro.length).toBeGreaterThan(20);
  });

  it("spreads a short row across categories", () => {
    const row = spreadAcrossCategories(TEMPLATES, 6);
    expect(row.length).toBe(Math.min(6, TEMPLATES.length));
    expect(new Set(row.map((t) => t.category)).size).toBe(Math.min(6, new Set(TEMPLATES.map((t) => t.category)).size));
  });

  it("finds templates by category", () => {
    expect(templatesInCategory("product-ads").every((t) => t.category === "product-ads")).toBe(true);
  });
});
