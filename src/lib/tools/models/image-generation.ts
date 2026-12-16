/**
 * Text-to-image models, best first. Prices and the sizes that pin each
 * price tier are in ./image-shared.ts; per_usd models return fal's whole
 * price in USD.
 */
import type { ToolModel } from "../fal-tools";
import { n, opts, prompt, rate, s, select } from "../field-helpers";
import {
  FLUX_FAST_IMAGE,
  FLUX_IMAGE,
  FLUX_SHAPES,
  IDEOGRAM,
  IDEOGRAM_SIZES,
  KLING_IMAGE4,
  KLING_IMAGE_SHAPES,
  KREA3,
  KREA3_SIZES,
  NANO_ASPECTS,
  NANO_PRO,
  QWEN3,
  QWEN3_SIZES,
  RECRAFT41,
  RECRAFT41_PRO,
  RECRAFT_PRESETS,
  SEEDREAM,
  SEEDREAM5_PRO,
  SEEDREAM5_PRO_SIZES,
  count,
  countOf,
  fluxResolution,
  ideogramCheck,
  ideogramPrice,
  ideogramQuality,
  ideogramSize,
  seedreamQuality,
  seedreamShape,
  seedreamSize,
  shapeField,
  sizeOf,
} from "./image-shared";

const tierLabel = (v: string) => v.toUpperCase();

function flux(o: { slug: string; label: string; note: string; table: Record<string, number> }): ToolModel {
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [prompt({ placeholder: "Editorial portrait of an elderly fisherman, overcast light, 85mm, film grain" }), select("aspect", "Shape", FLUX_SHAPES, "1:1"), fluxResolution],
    build: (v) => ({ prompt: s(v.prompt), aspect_ratio: s(v.aspect, "1:1"), resolution: s(v.resolution, "1k"), output_format: "png" }),
    estimate: (v) => ({ usd: rate(o.table, s(v.resolution, "1k")) }),
  };
}

function recraft(o: { slug: string; label: string; note: string; price: number }): ToolModel {
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [prompt({ maxLength: 10000, placeholder: "Flat vector poster of a mountain lake at dawn, bold shapes, limited warm palette" }), shapeField()],
    build: (v) => ({ prompt: s(v.prompt), image_size: RECRAFT_PRESETS[s(v.aspect, "1:1")] ?? "square_hd" }),
    estimate: () => ({ usd: o.price }),
  };
}

export const IMAGE_GENERATION_MODELS: ToolModel[] = [
  flux({ slug: "blackforestlabs/flux-3.1/text-to-image", label: "FLUX 3.1", note: "Black Forest Labs. Photoreal detail up to 4K.", table: FLUX_IMAGE }),
  {
    slug: "bytedance/seedream/v5.5/text-to-image",
    label: "Seedream 5.5",
    note: "ByteDance. Rich color and clean typography, up to 4 at once.",
    fields: [prompt({ placeholder: "A cozy bookshop window at dusk, warm light, rain on the glass, a cat on the sill" }), seedreamShape, seedreamQuality, count],
    build: (v) => ({ prompt: s(v.prompt), image_size: seedreamSize(v), num_images: countOf(v), output_format: "png" }),
    estimate: (v) => ({ usd: countOf(v) * rate(SEEDREAM, s(v.quality, "standard")) }),
  },
  {
    slug: "ideogram/v4.6",
    label: "Ideogram 4.6",
    note: "Best at text, logos and posters. 2K or 4K, draft to high quality.",
    fields: [prompt({ maxLength: 10000, placeholder: "A retro travel poster that reads \"VISIT LISBON\", trams and terracotta roofs, sunset palette" }), shapeField(), ideogramSize, ideogramQuality, count],
    build: (v) => ({ prompt: s(v.prompt), image_size: sizeOf(IDEOGRAM_SIZES[s(v.size, "2k")] ?? IDEOGRAM_SIZES["2k"], v), quality: s(v.quality, "medium"), num_images: countOf(v) }),
    estimate: (v) => ({ usd: countOf(v) * ideogramPrice(IDEOGRAM, v) }),
    check: ideogramCheck,
  },
  {
    slug: "fal-ai/nano-banana-pro",
    label: "Nano Banana Pro",
    note: "Google's Gemini Pro image model. Strong text and layout, up to 4K.",
    fields: [
      prompt({ maxLength: 50000, placeholder: "An infographic poster explaining how coffee is roasted, clean icons, labeled steps" }),
      select("aspect", "Shape", NANO_ASPECTS, "1:1"),
      select("resolution", "Quality", ["1K", "2K", "4K"], "1K"),
      count,
    ],
    build: (v) => ({ prompt: s(v.prompt), aspect_ratio: s(v.aspect, "1:1"), resolution: s(v.resolution, "1K"), num_images: countOf(v), output_format: "png", enable_web_search: false }),
    estimate: (v) => ({ usd: countOf(v) * rate(NANO_PRO, s(v.resolution, "1K")) }),
  },
  {
    slug: "kling/v4/text-to-image",
    label: "Kling Image 4",
    note: "Kuaishou's image model. 2K to 8K, up to 4 at once.",
    fields: [
      prompt({ maxLength: 50000, placeholder: "A misty tea plantation at sunrise, workers in conical hats, cinematic wide shot" }),
      select("aspect", "Shape", KLING_IMAGE_SHAPES, "1:1"),
      select("resolution", "Quality", ["2K", "4K", "8K"], "2K"),
      count,
    ],
    build: (v) => ({ prompt: s(v.prompt), aspect_ratio: s(v.aspect, "1:1"), resolution: s(v.resolution, "2K"), result_type: "single", num_images: countOf(v) }),
    estimate: (v) => ({ usd: countOf(v) * rate(KLING_IMAGE4, s(v.resolution, "2K")) }),
  },
  {
    slug: "bytedance/seedream/v5/pro/text-to-image",
    label: "Seedream 5 Pro",
    note: "ByteDance's flagship for dense layouts and text in 14 languages.",
    fields: [prompt({ placeholder: "A magazine cover with the headline \"SLOW TRAVEL\", a woman reading on a train, warm film tones" }), seedreamShape, seedreamQuality, count],
    build: (v) => ({ prompt: s(v.prompt), image_size: sizeOf(SEEDREAM5_PRO_SIZES[s(v.quality, "standard")] ?? SEEDREAM5_PRO_SIZES.high, v), num_images: countOf(v), output_format: "png" }),
    estimate: (v) => ({ usd: countOf(v) * rate(SEEDREAM5_PRO, s(v.quality, "standard")) }),
  },
  {
    slug: "krea/v3/text-to-image",
    label: "Krea 3",
    note: "Krea's photographic model with natural skin and light. 1K or 2K.",
    fields: [prompt({ maxLength: 5000, placeholder: "Candid photo of friends laughing at a night market, string lights, 35mm" }), shapeField(), select("size", "Size", ["1k", "2k"], "1k", tierLabel)],
    build: (v) => ({ prompt: s(v.prompt), image_size: sizeOf(KREA3_SIZES[s(v.size, "1k")] ?? KREA3_SIZES["2k"], v), reasoning_level: "medium", output_format: "png" }),
    estimate: (v) => ({ usd: rate(KREA3, s(v.size, "1k")) }),
  },
  {
    slug: "alibaba/qwen-image-3/text-to-image",
    label: "Qwen Image 3",
    note: "Alibaba Qwen. Complex text in images and close prompt following.",
    fields: [prompt({ maxLength: 5000, placeholder: "A chalkboard cafe menu with prices, hand-lettered, coffee cups on the counter" }), shapeField(), select("size", "Size", ["1k", "2k"], "1k", tierLabel), count],
    build: (v) => ({ prompt: s(v.prompt), image_size: sizeOf(QWEN3_SIZES[s(v.size, "1k")] ?? QWEN3_SIZES["2k"], v), num_images: countOf(v), output_format: "png" }),
    estimate: (v) => ({ usd: countOf(v) * rate(QWEN3, s(v.size, "1k")) }),
  },
  recraft({ slug: "fal-ai/recraft/v4.1/pro/text-to-image", label: "Recraft 4.1 Pro", note: "Design-first images for brand and print work, higher resolution.", price: RECRAFT41_PRO }),
  recraft({ slug: "fal-ai/recraft/v4.1/text-to-image", label: "Recraft 4.1", note: "Design-first images for brand and editorial work.", price: RECRAFT41 }),
  flux({ slug: "blackforestlabs/flux-3.1/fast/text-to-image", label: "FLUX 3.1 Fast", note: "Black Forest Labs' fast mode at half the price. 1K to 4K.", table: FLUX_FAST_IMAGE }),
  {
    slug: "fal-ai/nano-banana",
    label: "Nano Banana",
    note: "Google Gemini image model. Good at text in images.",
    fields: [
      prompt({ placeholder: "A product photo of a matte black water bottle on wet slate, soft studio light" }),
      { kind: "select", name: "aspect", label: "Shape", options: opts(NANO_ASPECTS), default: "1:1" },
      { kind: "number", name: "count", label: "Images", min: 1, max: 4, step: 1, default: 1 },
    ],
    build: (v) => ({ prompt: s(v.prompt), aspect_ratio: s(v.aspect, "1:1"), num_images: n(v.count, 1), output_format: "png" }),
    // per_image row ($0.0398 per image).
    estimate: (v) => ({ numImages: n(v.count, 1) }),
  },
];
