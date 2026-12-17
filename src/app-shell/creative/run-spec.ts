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
  JSON.stringify([item.id, item.kind, item.prompt, item.aspect, creativeModel(item.kind, item.model).id, item.override ?? null, item.kind === "video" ? item.from : refs]);

const toolHas = (toolId: RunSpec["toolId"], slug: string) => Boolean(getFalTool(toolId)?.models.some((m) => m.slug === slug));

/**
 * The tool run that makes one item. The model is the one the user set on the
 * card, else the one the agent chose. With reference images an image goes
 * through an edit model (the chosen one's, or Nano Banana Pro Edit); a video
 * animates the image it names, so it needs that image's URL.
 */
export function runSpecFor(item: CreativeItem, refs: readonly string[], sourceUrl?: string | null): RunSpec {
  const choice = creativeModel(item.kind, item.model);
  const toolId: RunSpec["toolId"] = item.kind === "video" ? "image-to-video" : refs.length ? "ai-image-editor" : "ai-image-generator";
  let slug = item.kind === "video" || !refs.length ? choice.slug : (choice.editSlug ?? DEFAULT_EDIT_SLUG);
  let base: Values = item.kind === "image" && refs.length && !choice.editSlug ? creativeModel("image", undefined).preset : choice.preset;
  if (item.override && toolHas(toolId, item.override.model)) {
    slug = item.override.model;
    base = item.override.values as Values;
  }
  const values = fitValues(toolId, slug, { ...base, prompt: item.prompt }, item.aspect);
  if (toolId === "image-to-video") return { toolId, model: slug, values: { ...values, ...(sourceUrl ? { image: sourceUrl } : {}) } };
  if (toolId === "ai-image-editor") return { toolId, model: slug, values: { ...values, images: [...refs] } };
  return { toolId, model: slug, values };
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
