import type { CreativeItem } from "@/lib/creative/planner";
import { getFalTool, getToolModel, type Values } from "@/lib/tools/fal-tools";
import type { RawModelPrice } from "@/lib/tool-prices";
import { DEFAULT_EDIT_SLUG, creativeModel } from "@/lib/creative/models";
import { runCoins } from "./price";

const ratio = (aspect: string) => {
  const [w, h] = aspect.split(":").map(Number);
  return w && h ? w / h : 1;
};

/**
 * Keeps only the values the model has fields for, and snaps the shape to the
 * nearest one it offers (4:5 becomes 3:4 on a model without 4:5).
 */
function fitValues(toolId: RunSpec["toolId"], slug: string, values: Values, aspect: string): Values {
  const tool = getFalTool(toolId);
  if (!tool) return values;
  const model = getToolModel(tool, slug);
  const names = new Set(model.fields.map((f) => f.name));
  const fitted: Values = Object.fromEntries(Object.entries(values).filter(([k]) => names.has(k)));
  const field = model.fields.find((f) => f.name === "aspect");
  if (field?.kind === "select") {
    const options = field.options.map((o) => o.value).filter((v) => v.includes(":"));
    fitted.aspect = options.includes(aspect)
      ? aspect
      : options.reduce((best, o) => (Math.abs(Math.log(ratio(o) / ratio(aspect))) < Math.abs(Math.log(ratio(best) / ratio(aspect))) ? o : best), options[0] ?? aspect);
  }
  return fitted;
}

export interface RunSpec {
  toolId: "ai-image-generator" | "ai-image-editor" | "image-to-video";
  model: string;
  values: Values;
}

export interface CreativePrices {
  image: RawModelPrice[];
  edit: RawModelPrice[];
  video: RawModelPrice[];
}

/** Changes whenever what the item would make changes, so an old result is never shown for a new prompt. */
export const itemSignature = (item: CreativeItem, refs: readonly string[]): string =>
  JSON.stringify([item.id, item.kind, item.prompt, item.aspect, creativeModel(item.kind, item.model).id, item.kind === "video" ? item.from : refs]);

/**
 * The tool run that makes one item, with the model the agent chose for it.
 * With reference images an image goes through that model's edit model (or
 * Nano Banana Pro Edit when it has none); a video animates the image it
 * names, so it needs that image's URL.
 */
export function runSpecFor(item: CreativeItem, refs: readonly string[], sourceUrl?: string | null): RunSpec {
  const choice = creativeModel(item.kind, item.model);
  if (item.kind === "video") {
    const values = fitValues("image-to-video", choice.slug, { ...choice.preset, prompt: item.prompt }, item.aspect);
    return { toolId: "image-to-video", model: choice.slug, values: { ...values, ...(sourceUrl ? { image: sourceUrl } : {}) } };
  }
  if (refs.length) {
    const slug = choice.editSlug ?? DEFAULT_EDIT_SLUG;
    const preset = choice.editSlug ? choice.preset : creativeModel("image", undefined).preset;
    return { toolId: "ai-image-editor", model: slug, values: { ...fitValues("ai-image-editor", slug, { ...preset, prompt: item.prompt }, item.aspect), images: [...refs] } };
  }
  return { toolId: "ai-image-generator", model: choice.slug, values: fitValues("ai-image-generator", choice.slug, { ...choice.preset, prompt: item.prompt }, item.aspect) };
}

/** The shape the item will come out in: the planned one, or the nearest the model offers. */
export const itemAspect = (item: CreativeItem, refs: readonly string[]): string => {
  const a = runSpecFor(item, refs).values.aspect;
  return typeof a === "string" && a.includes(":") ? a : item.aspect;
};

/** What making the item costs in computational credits, or null when a price is missing. */
export function itemCoins(item: CreativeItem, refs: readonly string[], prices: CreativePrices): number | null {
  const spec = runSpecFor(item, refs);
  const tool = getFalTool(spec.toolId);
  if (!tool) return null;
  const model = getToolModel(tool, spec.model);
  if (model.slug !== spec.model) return null;
  const table = spec.toolId === "image-to-video" ? prices.video : spec.toolId === "ai-image-editor" ? prices.edit : prices.image;
  return runCoins(table, model, spec.values);
}
