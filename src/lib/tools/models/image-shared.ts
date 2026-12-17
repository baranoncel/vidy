/**
 * Shared pieces of the image model contracts: fal's documented prices and
 * the exact output sizes we send so each price tier is known before the run.
 * Prices are copied from each model page (https://fal.ai/models/<slug>/llms.txt,
 * "## Pricing", checked 2026-12-16). The DB row for each slug is per_usd at
 * 1.0, so an estimate's usd is the whole fal price.
 */
import type { ToolField, Values } from "../fal-tools";
import { n, s, select } from "../field-helpers";

export interface Size {
  width: number;
  height: number;
}
export type SizeTable = Record<string, Size>;

export const MAX_COUNT = 4;
export const count: ToolField = { kind: "number", name: "count", label: "Images", min: 1, max: MAX_COUNT, step: 1, default: 1 };
export const countOf = (v: Values): number => Math.min(MAX_COUNT, Math.max(1, Math.round(n(v.count, 1))));
export const SHAPES = ["1:1", "16:9", "9:16", "4:3", "3:4"] as const;
export const shapeField = (values: readonly string[] = SHAPES, def = "1:1"): ToolField => select("aspect", "Shape", values, def);

/** The size for the chosen shape in a tier, falling back to square. */
export const sizeOf = (table: SizeTable, v: Values): Size => table[s(v.aspect, "1:1")] ?? table["1:1"];

/** Sizes of at most 1024 x 1024 pixels in area, for "1K" price tiers. */
export const SIZES_1K: SizeTable = {
  "1:1": { width: 1024, height: 1024 },
  "16:9": { width: 1280, height: 720 },
  "9:16": { width: 720, height: 1280 },
  "4:3": { width: 1152, height: 864 },
  "3:4": { width: 864, height: 1152 },
};
/** Sizes of at most 2048 x 2048 pixels in area (multiples of 16). */
export const SIZES_2K: SizeTable = {
  "1:1": { width: 2048, height: 2048 },
  "16:9": { width: 2560, height: 1440 },
  "9:16": { width: 1440, height: 2560 },
  "4:3": { width: 2304, height: 1728 },
  "3:4": { width: 1728, height: 2304 },
};

/* FLUX 3.1 (generate and edit): $0.03 at 1K, $0.06 at 2K, $0.28 at 4K per image; shape and reference images do not change it. */
export const FLUX_IMAGE: Record<string, number> = { "1k": 0.03, "2k": 0.06, "4k": 0.28 };
/* FLUX 3.1 Fast (generate and edit): $0.015 at 1K, $0.04 at 2K, $0.11 at 4K per image; shape and up to 10 reference images do not change it. */
export const FLUX_FAST_IMAGE: Record<string, number> = { "1k": 0.015, "2k": 0.04, "4k": 0.11 };
export const FLUX_SHAPES = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"] as const;
export const fluxResolution = select("resolution", "Quality", ["1k", "2k", "4k"], "1k", (v) => v.toUpperCase());

/*
 * Seedream 5.5 bills by the pixels of the returned image: $0.03 up to
 * 2,601,123 px, $0.0525 up to 4,624,220 px. Presets can come back at a
 * different size, so we send explicit sizes that sit inside each tier and the
 * quoted price is exact. Edit adds $0.012 per input image per output.
 */
export const SEEDREAM: Record<string, number> = { standard: 0.03, high: 0.0525 };
export const SEEDREAM_INPUT_IMAGE = 0.012;
export const SEEDREAM_SIZES: Record<string, SizeTable> = {
  standard: {
    "1:1": { width: 1536, height: 1536 },
    "16:9": { width: 2048, height: 1152 },
    "9:16": { width: 1152, height: 2048 },
    "4:3": { width: 1792, height: 1344 },
    "3:4": { width: 1344, height: 1792 },
  },
  high: SIZES_2K,
};
export const seedreamQuality = select("quality", "Quality", ["standard", "high"], "standard", (v) => (v === "high" ? "2K" : "1.5K"));
export const seedreamShape = select("aspect", "Shape", Object.keys(SEEDREAM_SIZES.standard), "1:1");
export const seedreamSize = (v: Values): Size => sizeOf(SEEDREAM_SIZES[s(v.quality, "standard")] ?? SEEDREAM_SIZES.high, v);

/*
 * Seedream 5 Pro (tentative list price): $0.0675 per output image up to
 * 1536 x 1536 pixels in area, $0.135 above that up to 2048 x 2048. Edit: the
 * first input image is free and each additional one adds $0.0045 per output.
 * Sizes must be between 921,600 and 4,624,220 pixels.
 */
export const SEEDREAM5_PRO: Record<string, number> = { standard: 0.0675, high: 0.135 };
export const SEEDREAM5_PRO_EXTRA_INPUT = 0.0045;
export const SEEDREAM5_PRO_SIZES: Record<string, SizeTable> = {
  standard: {
    "1:1": { width: 1536, height: 1536 },
    "16:9": { width: 2048, height: 1152 },
    "9:16": { width: 1152, height: 2048 },
    "4:3": { width: 1664, height: 1248 },
    "3:4": { width: 1248, height: 1664 },
  },
  high: SIZES_2K,
};

/*
 * Ideogram 4.6 per output image. At 2K or below (up to 4,194,304 px): very
 * low $0.008, low $0.03, medium $0.06, high $0.10. Above 2K: low $0.06,
 * medium $0.12, high $0.20; very low is limited to 2K. Edit at 2K or below:
 * very low $0.008, low $0.03, medium $0.06, high $0.22; above 2K: low $0.06,
 * medium $0.20, high $0.60. Reference images are free. Sizes are multiples
 * of 32 inside each tier.
 */
export const IDEOGRAM: Record<string, Record<string, number>> = {
  "2k": { very_low: 0.008, low: 0.03, medium: 0.06, high: 0.1 },
  "4k": { low: 0.06, medium: 0.12, high: 0.2 },
};
export const IDEOGRAM_EDIT: Record<string, Record<string, number>> = {
  "2k": { very_low: 0.008, low: 0.03, medium: 0.06, high: 0.22 },
  "4k": { low: 0.06, medium: 0.2, high: 0.6 },
};
export const IDEOGRAM_SIZES: Record<string, SizeTable> = {
  "2k": {
    "1:1": { width: 2048, height: 2048 },
    "16:9": { width: 2720, height: 1536 },
    "9:16": { width: 1536, height: 2720 },
    "4:3": { width: 2368, height: 1760 },
    "3:4": { width: 1760, height: 2368 },
  },
  "4k": {
    "1:1": { width: 4096, height: 4096 },
    "16:9": { width: 4096, height: 2304 },
    "9:16": { width: 2304, height: 4096 },
    "4:3": { width: 4096, height: 3072 },
    "3:4": { width: 3072, height: 4096 },
  },
};
export const ideogramQuality = select("quality", "Quality", ["very_low", "low", "medium", "high"], "medium", (v) =>
  v === "very_low" ? "Draft" : v[0].toUpperCase() + v.slice(1),
);
export const ideogramSize = select("size", "Size", ["2k", "4k"], "2k", (v) => v.toUpperCase());
export const ideogramPrice = (table: Record<string, Record<string, number>>, v: Values): number => {
  const tier = table[s(v.size, "2k")] ?? table["4k"];
  return tier[s(v.quality, "medium")] ?? Math.max(...Object.values(tier));
};
export const ideogramCheck = (v: Values): Record<string, string> =>
  s(v.quality, "medium") === "very_low" && s(v.size, "2k") !== "2k" ? { quality: "Draft quality is limited to 2K." } : {};

/* Qwen Image 3: $0.04 per image at 1K, $0.075 at 2K. We send sizes of at most 1024 x 1024 or 2048 x 2048 pixels in area. */
export const QWEN3: Record<string, number> = { "1k": 0.04, "2k": 0.075 };
export const QWEN3_SIZES: Record<string, SizeTable> = { "1k": SIZES_1K, "2k": SIZES_2K };

/*
 * Krea 3: $0.03 at 1K and $0.06 above 1K per image (medium reasoning, the
 * only level offered). Edit adds per reference image $0.02 at 1K, $0.07
 * above. Sizes are multiples of 16 and at most 4,220,160 px.
 */
export const KREA3: Record<string, number> = { "1k": 0.03, "2k": 0.06 };
export const KREA3_REFERENCE: Record<string, number> = { "1k": 0.02, "2k": 0.07 };
export const KREA3_SIZES: Record<string, SizeTable> = { "1k": SIZES_1K, "2k": SIZES_2K };

/* Recraft 4.1: $0.035 per image. Recraft 4.1 Pro: $0.21 per image. One image per request. */
export const RECRAFT41 = 0.035;
export const RECRAFT41_PRO = 0.21;
export const RECRAFT_PRESETS: Record<string, string> = {
  "1:1": "square_hd",
  "16:9": "landscape_16_9",
  "9:16": "portrait_16_9",
  "4:3": "landscape_4_3",
  "3:4": "portrait_4_3",
};

/* Nano Banana Pro (generate and edit): $0.15 per image; 4K outputs are charged at double ($0.30). Web search is never enabled. */
export const NANO_PRO: Record<string, number> = { "1K": 0.15, "2K": 0.15, "4K": 0.3 };
export const NANO_ASPECTS = ["1:1", "16:9", "9:16", "4:5", "3:4", "4:3", "3:2", "2:3", "21:9"] as const;

/* Kling Image 4: $0.063 per image at 2K, $0.094 at 4K, $0.157 at 8K; image to image adds $0.003 per reference image per request. */
export const KLING_IMAGE4: Record<string, number> = { "2K": 0.063, "4K": 0.094, "8K": 0.157 };
export const KLING_IMAGE4_REFERENCE = 0.003;
export const KLING_IMAGE_SHAPES = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "21:9"] as const;

/* Photo-in, photo-out models billed by output size ------------------------ */

/**
 * One million pixels: the most a relight or camera-angle output is sized to.
 * fal does not say whether its megapixel is 10^6 or 2^20 pixels, or whether it
 * rounds up, so staying under 10^6 keeps every reading at one billed megapixel.
 */
export const PHOTO_MAX_PX = 1_000_000;
const PHOTO_SIZE_STEP = 16;

/**
 * The input's shape scaled down to at most `maxPx` pixels, on a 16 px grid.
 * Without a measured size (a quote before upload) it is the largest square.
 */
export function fitWithin(frame: { width: number; height: number } | undefined, maxPx = PHOTO_MAX_PX): Size {
  const f = frame && frame.width > 0 && frame.height > 0 ? frame : { width: maxPx, height: maxPx };
  const scale = Math.min(1, Math.sqrt(maxPx / (f.width * f.height)));
  const snap = (x: number) => Math.max(PHOTO_SIZE_STEP, Math.floor((x * scale) / PHOTO_SIZE_STEP) * PHOTO_SIZE_STEP);
  return { width: snap(f.width), height: snap(f.height) };
}

/** Megapixels billed for an output of this size, rounded up to whole megapixels. */
export const billedMegapixels = (size: Size): number => Math.max(1, Math.ceil((size.width * size.height) / 1_000_000));
