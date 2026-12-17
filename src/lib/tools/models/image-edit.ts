/**
 * Image editing models (edit with one or more reference images), best
 * first. Prices and the sizes that pin each price tier are in
 * ./image-shared.ts; per_usd models return fal's whole price in USD.
 */
import type { ToolModel, Values } from "../fal-tools";
import { list, media, prompt, rate, s, select } from "../field-helpers";
import {
  FLUX_FAST_IMAGE,
  FLUX_IMAGE,
  IDEOGRAM_EDIT,
  IDEOGRAM_SIZES,
  KLING_IMAGE4,
  KLING_IMAGE4_REFERENCE,
  KLING_IMAGE_SHAPES,
  KREA3,
  KREA3_REFERENCE,
  KREA3_SIZES,
  NANO_ASPECTS,
  NANO_PRO,
  QWEN3,
  QWEN3_SIZES,
  SEEDREAM,
  SEEDREAM5_PRO,
  SEEDREAM5_PRO_EXTRA_INPUT,
  SEEDREAM5_PRO_SIZES,
  SEEDREAM_INPUT_IMAGE,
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
/** The form requires at least one image, so a quote before upload counts one. */
const inputCount = (v: Values): number => Math.max(1, list(v.images).length);
const editImages = (max: number, hint?: string) => media("images", "Images to edit", ["image"], { multiple: max, ...(hint ? { hint } : {}) });
const editPrompt = (maxLength: number, placeholder = "Make the jacket red and keep everything else the same") =>
  prompt({ label: "What to change", maxLength, placeholder });

function fluxEdit(o: { slug: string; label: string; note: string; table: Record<string, number> }): ToolModel {
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [editImages(10), editPrompt(2500), fluxResolution],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), resolution: s(v.resolution, "1k"), output_format: "png" }),
    estimate: (v) => ({ usd: rate(o.table, s(v.resolution, "1k")) }),
  };
}

export const IMAGE_EDIT_MODELS: ToolModel[] = [
  fluxEdit({ slug: "blackforestlabs/flux-3.1/edit-image", label: "FLUX 3.1 Edit", note: "Precise edits. Accepts up to 10 reference images.", table: FLUX_IMAGE }),
  {
    slug: "bytedance/seedream/v5.5/edit",
    label: "Seedream 5.5 Edit",
    note: "Combine and restyle images. Up to 10 reference images.",
    fields: [editImages(10), editPrompt(2500, "Put the product from the first image on the table in the second"), seedreamShape, seedreamQuality],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), image_size: seedreamSize(v), num_images: 1, output_format: "png" }),
    estimate: (v) => ({ usd: rate(SEEDREAM, s(v.quality, "standard")) + SEEDREAM_INPUT_IMAGE * inputCount(v) }),
  },
  {
    slug: "fal-ai/nano-banana-pro/edit",
    label: "Nano Banana Pro Edit",
    note: "Google's Gemini Pro image model. Up to 8 reference images, up to 4K.",
    fields: [
      editImages(8),
      editPrompt(50000, "Turn this sketch into a finished product render on a white background"),
      select("aspect", "Shape", ["auto", ...NANO_ASPECTS], "auto", (v) => (v === "auto" ? "Match input" : v)),
      select("resolution", "Quality", ["1K", "2K", "4K"], "1K"),
    ],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), aspect_ratio: s(v.aspect, "auto"), resolution: s(v.resolution, "1K"), num_images: 1, output_format: "png", enable_web_search: false }),
    estimate: (v) => ({ usd: rate(NANO_PRO, s(v.resolution, "1K")) }),
  },
  {
    slug: "ideogram/v4.6/edit",
    label: "Ideogram 4.6 Edit",
    note: "Edits with clean text and lettering. 2K or 4K, draft to high quality.",
    fields: [
      editImages(5, "The first image is edited. Up to 4 more guide the result."),
      editPrompt(10000, "Change the sign to read \"OPEN LATE\" in the same neon style"),
      shapeField(),
      ideogramSize,
      ideogramQuality,
    ],
    build: (v) => {
      const [image, ...refs] = list(v.images);
      return {
        image_url: image,
        ...(refs.length ? { reference_image_urls: refs } : {}),
        prompt: s(v.prompt),
        image_size: sizeOf(IDEOGRAM_SIZES[s(v.size, "2k")] ?? IDEOGRAM_SIZES["2k"], v),
        quality: s(v.quality, "medium"),
        num_images: 1,
      };
    },
    estimate: (v) => ({ usd: ideogramPrice(IDEOGRAM_EDIT, v) }),
    check: ideogramCheck,
  },
  {
    slug: "kling/v4/image-to-image",
    label: "Kling Image 4 Edit",
    note: "Kuaishou's image model. Up to 10 reference images, 2K to 8K.",
    fields: [
      editImages(10),
      editPrompt(50000, "Dress the person from the first image in the coat from the second, studio portrait"),
      select("aspect", "Shape", ["auto", ...KLING_IMAGE_SHAPES], "auto", (v) => (v === "auto" ? "Match input" : v)),
      select("resolution", "Quality", ["2K", "4K", "8K"], "2K"),
    ],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), aspect_ratio: s(v.aspect, "auto"), resolution: s(v.resolution, "2K"), result_type: "single", num_images: 1 }),
    estimate: (v) => ({ usd: rate(KLING_IMAGE4, s(v.resolution, "2K")) + KLING_IMAGE4_REFERENCE * inputCount(v) }),
  },
  {
    slug: "bytedance/seedream/v5/pro/edit",
    label: "Seedream 5 Pro Edit",
    note: "Changes one element and keeps the rest intact. Up to 10 reference images.",
    fields: [editImages(10), editPrompt(2500, "Replace the mug with a glass of orange juice, keep the lighting the same"), seedreamShape, seedreamQuality],
    build: (v) => ({
      prompt: s(v.prompt),
      image_urls: list(v.images),
      image_size: sizeOf(SEEDREAM5_PRO_SIZES[s(v.quality, "standard")] ?? SEEDREAM5_PRO_SIZES.high, v),
      num_images: 1,
      output_format: "png",
    }),
    estimate: (v) => ({ usd: rate(SEEDREAM5_PRO, s(v.quality, "standard")) + SEEDREAM5_PRO_EXTRA_INPUT * (inputCount(v) - 1) }),
  },
  {
    slug: "krea/v3/edit",
    label: "Krea 3 Edit",
    note: "Edit and combine up to 8 images with natural, photographic results.",
    fields: [editImages(8), editPrompt(5000, "Place the person from the first image in the cafe from the second"), shapeField(), select("size", "Size", ["1k", "2k"], "1k", tierLabel)],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), image_size: sizeOf(KREA3_SIZES[s(v.size, "1k")] ?? KREA3_SIZES["2k"], v), reasoning_level: "medium", output_format: "png" }),
    estimate: (v) => ({ usd: rate(KREA3, s(v.size, "1k")) + rate(KREA3_REFERENCE, s(v.size, "1k")) * inputCount(v) }),
  },
  {
    slug: "alibaba/qwen-image-3/edit",
    label: "Qwen Image 3 Edit",
    note: "Keeps faces and identity while editing. Up to 3 images.",
    fields: [editImages(3), editPrompt(5000, "Change the background to a snowy mountain and keep the person unchanged"), shapeField(), select("size", "Size", ["1k", "2k"], "1k", tierLabel)],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), image_size: sizeOf(QWEN3_SIZES[s(v.size, "1k")] ?? QWEN3_SIZES["2k"], v), num_images: 1, output_format: "png" }),
    estimate: (v) => ({ usd: rate(QWEN3, s(v.size, "1k")) }),
  },
  fluxEdit({ slug: "blackforestlabs/flux-3.1/fast/edit-image", label: "FLUX 3.1 Fast Edit", note: "Black Forest Labs' fast mode at half the price. Up to 10 images.", table: FLUX_FAST_IMAGE }),
  {
    slug: "fal-ai/nano-banana/edit",
    label: "Nano Banana Edit",
    note: "Describe the change. Accepts up to 4 reference images.",
    fields: [editImages(4), editPrompt(2500, "Replace the background with a sunlit beach and keep the person unchanged")],
    build: (v) => ({ prompt: s(v.prompt), image_urls: list(v.images), num_images: 1, output_format: "png" }),
    // per_image row ($0.0398 per image).
    estimate: () => ({ numImages: 1 }),
  },
];
