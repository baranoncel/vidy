import type { CreativeItem } from "@/lib/creative/planner";
import { getFalTool, getToolModel, type Values } from "@/lib/tools/fal-tools";
import type { RawModelPrice } from "@/lib/tool-prices";
import { runCoins } from "./price";

export const IMAGE_MODEL = "fal-ai/nano-banana-pro";
export const IMAGE_EDIT_MODEL = "fal-ai/nano-banana-pro/edit";
export const VIDEO_MODEL = "kling/v4/flash/image-to-video";
const IMAGE_RESOLUTION = "2K";
const VIDEO_SECONDS = "5";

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
  JSON.stringify([item.id, item.kind, item.prompt, item.aspect, item.kind === "video" ? item.from : refs]);

/**
 * The tool run that makes one item. Images use Nano Banana Pro, through the
 * edit model when the user gave reference images; a video animates the image
 * it names with Kling 4.0 Flash, so it needs that image's URL.
 */
export function runSpecFor(item: CreativeItem, refs: readonly string[], sourceUrl?: string | null): RunSpec {
  if (item.kind === "video") {
    return { toolId: "image-to-video", model: VIDEO_MODEL, values: { prompt: item.prompt, duration: VIDEO_SECONDS, ...(sourceUrl ? { image: sourceUrl } : {}) } };
  }
  if (refs.length) {
    return { toolId: "ai-image-editor", model: IMAGE_EDIT_MODEL, values: { prompt: item.prompt, images: [...refs], aspect: item.aspect, resolution: IMAGE_RESOLUTION } };
  }
  return { toolId: "ai-image-generator", model: IMAGE_MODEL, values: { prompt: item.prompt, aspect: item.aspect, resolution: IMAGE_RESOLUTION, count: 1 } };
}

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
