import { describe, expect, it } from "vitest";
import { acceptedInputKinds } from "./input-kinds";
import { FAL_TOOLS, getToolModel, validateValues } from "@/lib/tools/fal-tools";
import { LIVE_TOOLS } from "./tools";
import { ALL_MEDIA as SHOWCASE, SHOWCASE_CDN, showcaseHref } from "./showcase";

describe("showcase", () => {
  it("has unique ids", () => {
    expect(new Set(SHOWCASE.map((s) => s.id)).size).toBe(SHOWCASE.length);
  });

  it.each(SHOWCASE.map((s) => [s.id, s] as const))("%s uses a real model with settings it accepts", (_id, item) => {
    const tool = FAL_TOOLS[item.toolId];
    expect(tool).toBeDefined();
    const model = getToolModel(tool, item.model);
    expect(model.slug).toBe(item.model);
    const { errors } = validateValues(model, { ...item.settings, prompt: item.prompt });
    // Media inputs are not stored with the item; every other field must validate.
    const nonMedia = Object.keys(errors).filter((k) => model.fields.find((f) => f.name === k)?.kind !== "media");
    expect(nonMedia).toEqual([]);
  });

  it("links every item to a published tool page and existing inputs the tool accepts", () => {
    const live = new Set(LIVE_TOOLS.map((t) => t.slug));
    for (const item of SHOWCASE) {
      expect(live.has(item.toolSlug), item.id).toBe(true);
      const accepts = acceptedInputKinds(item.toolId, item.model);
      for (const id of [item.from, ...(item.inputs ?? [])].filter(Boolean)) {
        const kind = SHOWCASE.find((s) => s.id === id)?.kind;
        expect(kind !== undefined && accepts.has(kind), `${item.id}: ${id}`).toBe(true);
      }
      if (item.inputs) expect(item.inputs[0], item.id).toBe(item.from);
    }
  });

  it("points republished files at new keys of its own folder, never at the default names", () => {
    const defaults = /\/(video|preview|poster|image|thumb)\.(mp4|jpg|webp)$/;
    for (const item of SHOWCASE) {
      for (const url of [...Object.values(item.files ?? {}), item.fromCopy?.still].filter(Boolean) as string[]) {
        expect(url.startsWith(`${SHOWCASE_CDN}/${item.id}/`), `${item.id}: ${url}`).toBe(true);
        expect(defaults.test(url), `${item.id}: ${url}`).toBe(false);
      }
      if (item.fromCopy) expect(SHOWCASE.some((s) => s.id === item.fromCopy!.of), item.id).toBe(true);
      if (item.kind === "video") expect(item.files?.image ?? item.files?.thumb, item.id).toBeUndefined();
      else expect(item.files?.video ?? item.files?.preview ?? item.files?.poster, item.id).toBeUndefined();
    }
  });

  it("reruns with the same model and prompt", () => {
    const href = showcaseHref(SHOWCASE[0]);
    const q = new URLSearchParams(href.split("?")[1]);
    expect(href.startsWith("/app/video?")).toBe(true);
    expect(q.get("model")).toBe(SHOWCASE[0].model);
    expect(q.get("prompt")).toBe(SHOWCASE[0].prompt);
  });
});
