/**
 * The newest image models on fal (checked 2026-12-16). Prices are fal's
 * documented rates, copied from each model page
 * (https://fal.ai/models/<slug>/llms.txt, "## Pricing"); the DB row for each
 * slug is per_usd at 1.0, so the estimate below is the whole price.
 */
import type { ToolModel, Values } from "../fal-tools";
import { list, media, n, prompt, rate, s, select } from "../field-helpers";

const count = { kind: "number", name: "count", label: "Images", min: 1, max: 4, step: 1, default: 1 } as const;
const countOf = (v: Values) => Math.min(4, Math.max(1, Math.round(n(v.count, 1))));

/* FLUX 3.1 (generate and edit): $0.03 at 1K, $0.06 at 2K, $0.28 at 4K per image; shape and reference images do not change it. */
const FLUX_IMAGE: Record<string, number> = { "1k": 0.03, "2k": 0.06, "4k": 0.28 };
const FLUX_SHAPES = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"] as const;
const fluxResolution = select("resolution", "Quality", ["1k", "2k", "4k"], "1k", (v) => v.toUpperCase());

/*
 * Seedream 5.5 bills by the pixels of the returned image: $0.03 up to
 * 2,601,123 px, $0.0525 up to 4,624,220 px. Presets can come back at a
 * different size, so we send explicit sizes that sit inside each tier and the
 * quoted price is exact. Edit adds $0.012 per input image per output.
 */
const SEEDREAM: Record<string, number> = { standard: 0.03, high: 0.0525 };
const SEEDREAM_INPUT_IMAGE = 0.012;
const SEEDREAM_SIZES: Record<string, Record<string, { width: number; height: number }>> = {
  standard: {
    "1:1": { width: 1536, height: 1536 },
    "16:9": { width: 2048, height: 1152 },
    "9:16": { width: 1152, height: 2048 },
    "4:3": { width: 1792, height: 1344 },
    "3:4": { width: 1344, height: 1792 },
  },
  high: {
    "1:1": { width: 2048, height: 2048 },
    "16:9": { width: 2560, height: 1440 },
    "9:16": { width: 1440, height: 2560 },
    "4:3": { width: 2304, height: 1728 },
    "3:4": { width: 1728, height: 2304 },
  },
};
const seedreamQuality = select("quality", "Quality", ["standard", "high"], "standard", (v) => (v === "high" ? "2K" : "1.5K"));
const seedreamShape = select("aspect", "Shape", Object.keys(SEEDREAM_SIZES.standard), "1:1");
const seedreamSize = (v: Values) => {
  const tier = SEEDREAM_SIZES[s(v.quality, "standard")] ?? SEEDREAM_SIZES.high;
  return tier[s(v.aspect, "1:1")] ?? tier["1:1"];
};

export const IMAGE_GENERATION_MODELS: ToolModel[] = [
  {
    slug: "blackforestlabs/flux-3.1/text-to-image",
    label: "FLUX 3.1",
    note: "Black Forest Labs' newest. Photoreal detail up to 4K.",
    fields: [
      prompt({ placeholder: "Editorial portrait of an elderly fisherman, overcast light, 85mm, film grain" }),
      select("aspect", "Shape", FLUX_SHAPES, "1:1"),
      fluxResolution,
    ],
    build: (v) => ({ prompt: s(v.prompt), aspect_ratio: s(v.aspect, "1:1"), resolution: s(v.resolution, "1k"), output_format: "png" }),
    estimate: (v) => ({ usd: rate(FLUX_IMAGE, s(v.resolution, "1k")) }),
  },
  {
    slug: "bytedance/seedream/v5.5/text-to-image",
    label: "Seedream 5.5",
    note: "ByteDance. Rich color and clean typography, up to 4 at once.",
    fields: [prompt({ placeholder: "A cozy bookshop window at dusk, warm light, rain on the glass, a cat on the sill" }), seedreamShape, seedreamQuality, count],
    build: (v) => ({ prompt: s(v.prompt), image_size: seedreamSize(v), num_images: countOf(v), output_format: "png" }),
    estimate: (v) => ({ usd: countOf(v) * rate(SEEDREAM, s(v.quality, "standard")) }),
  },
];

export const IMAGE_EDIT_MODELS: ToolModel[] = [
  {
    slug: "blackforestlabs/flux-3.1/edit-image",
    label: "FLUX 3.1 Edit",
    note: "Precise edits. Accepts up to 10 reference images.",
    fields: [
      media("images", "Images to edit", ["image"], { multiple: 10 }),
      prompt({ label: "What to change", placeholder: "Make the jacket red and keep everything else the same" }),
      fluxResolution,
    ],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), resolution: s(v.resolution, "1k"), output_format: "png" }),
    estimate: (v) => ({ usd: rate(FLUX_IMAGE, s(v.resolution, "1k")) }),
  },
  {
    slug: "bytedance/seedream/v5.5/edit",
    label: "Seedream 5.5 Edit",
    note: "Combine and restyle images. Up to 10 reference images.",
    fields: [
      media("images", "Images to edit", ["image"], { multiple: 10 }),
      prompt({ label: "What to change", placeholder: "Put the product from the first image on the table in the second" }),
      seedreamShape,
      seedreamQuality,
    ],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), image_size: seedreamSize(v), num_images: 1, output_format: "png" }),
    estimate: (v) => ({ usd: rate(SEEDREAM, s(v.quality, "standard")) + SEEDREAM_INPUT_IMAGE * Math.max(1, list(v.images).length) }),
  },
];

/* Bria RMBG 3.0: $0.018 per image. */
export const BACKGROUND_REMOVAL_MODELS: ToolModel[] = [
  {
    slug: "bria/rmbg-3",
    label: "Bria RMBG 3.0",
    note: "Newest Bria model. Clean edges on hair and fur.",
    fields: [media("image", "Image", ["image"])],
    build: (v) => ({ image_url: s(v.image) }),
    estimate: () => ({ usd: 0.018 }),
  },
];
