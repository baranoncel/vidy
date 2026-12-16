/**
 * Reference-to-video models, best first: one or more images of a subject,
 * character or product kept consistent in a new clip described by the
 * prompt. Only reference images are sent (no reference video or audio), so
 * no model below bills input duration. Price tables and their sources are in
 * ./video-shared.ts; each estimate returns fal's whole price in USD.
 */
import type { ToolModel, Values } from "../fal-tools";
import { list, s } from "../field-helpers";
import {
  FLUX_VIDEO_REFERENCE,
  GROK,
  GROK_DURATIONS,
  GROK_IMAGE_FEE,
  HAPPY_WAN,
  KLING4,
  KLING_FLASH,
  MINIMAX_H3,
  MINIMAX_H3_EXTRA_REFERENCE,
  MINIMAX_H3_FREE_REFERENCES,
  PIXVERSE7,
  SEEDANCE,
  SEEDANCE_DURATIONS,
  SEEDANCE_FLASH,
  VEO,
  VEO_FAST_REFERENCE,
  VIDU_Q4,
  WAN3,
  audioRate,
  durations,
  fluxResolutionLabel,
  minimaxResolutionLabel,
  perSecond,
  referenceImages,
  resOf,
  resolutions,
  scenePrompt,
  secondsOf,
  shapes,
  soundOn,
  soundToggle,
} from "./video-shared";

/** At least one image is required by the form, so a quote before upload counts one. */
const imagesOf = (v: Values): string[] => list(v.images);
const imageCount = (v: Values): number => Math.max(1, imagesOf(v).length);

const refPrompt = (maxLength: number, placeholder = "The woman from the first image walks through a sunlit market holding the bag from the second image") =>
  scenePrompt({ maxLength, placeholder });

/** Veo 3.1 reference-to-video: Google accepts up to 3 subject images; the clip is always 8 s. */
const VEO_MAX_REFERENCES = 3;
const VEO_REFERENCE_SECONDS = 8;

function veoReference(o: { slug: string; label: string; note: string; table: Record<string, readonly [number, number]> }): ToolModel {
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [
      referenceImages(VEO_MAX_REFERENCES, "Up to 3 images of the same subject, character or product."),
      refPrompt(20000, "The robot from the images waters plants on a sunny balcony, gentle camera pan"),
      shapes(["16:9", "9:16"]),
      resolutions(Object.keys(o.table), "720p", (v) => (v === "4k" ? "4K" : v)),
      soundToggle,
    ],
    build: (v) => ({ image_urls: imagesOf(v), prompt: s(v.prompt), duration: "8s", aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p"), generate_audio: soundOn(v) }),
    estimate: (v) => ({ usd: VEO_REFERENCE_SECONDS * audioRate(o.table, resOf(v, "720p"), soundOn(v)) }),
  };
}

function klingReference(o: { slug: string; label: string; note: string; table: Record<string, number>; durations: readonly string[]; resolutions: readonly string[] }): ToolModel {
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [
      referenceImages(10, "Up to 10 images. Refer to them in the prompt as @Image1, @Image2 and so on."),
      refPrompt(26000, "@Image1 rides a bicycle through autumn leaves in a quiet park, slow tracking shot"),
      durations(o.durations, "5"),
      shapes(),
      ...(o.resolutions.length > 1 ? [resolutions(o.resolutions, "1080p", (v) => (v === "4k" ? "4K" : v))] : []),
    ],
    build: (v) => ({
      image_urls: imagesOf(v),
      prompt: s(v.prompt),
      duration: secondsOf(v, "5"),
      aspect_ratio: s(v.aspect, "16:9"),
      resolution: o.resolutions.length > 1 ? resOf(v, "1080p") : o.resolutions[0],
    }),
    estimate: (v) => ({ usd: perSecond(o.table, o.resolutions.length > 1 ? resOf(v, "1080p") : o.resolutions[0], secondsOf(v, "5")) }),
  };
}

function seedanceReference(tier: "pro" | "flash"): ToolModel {
  const pro = tier === "pro";
  const table = pro ? SEEDANCE : SEEDANCE_FLASH;
  return {
    slug: pro ? "bytedance/seedance-2.5/reference-to-video" : "bytedance/seedance-2.5/flash/reference-to-video",
    label: pro ? "Seedance 2.5" : "Seedance 2.5 Flash",
    note: pro ? "ByteDance's top Seedance keeps characters and products consistent, with sound." : "ByteDance's fast Seedance from reference images, with sound. 480p or 720p.",
    fields: [
      referenceImages(pro ? 30 : 10, `Up to ${pro ? 30 : 10} images. Refer to them in the prompt as @Image1, @Image2 and so on.`),
      refPrompt(2500, "@Image1 unboxes the sneakers from @Image2 at a kitchen table, natural light"),
      durations(SEEDANCE_DURATIONS, "5"),
      shapes(),
      resolutions(Object.keys(table), "720p"),
      soundToggle,
    ],
    build: (v) => ({
      image_urls: imagesOf(v),
      prompt: s(v.prompt),
      task: "reference",
      duration: s(v.duration, "5"),
      aspect_ratio: s(v.aspect, "16:9"),
      resolution: resOf(v, "720p"),
      generate_audio: soundOn(v),
      codec: "H264",
    }),
    estimate: (v) => ({ usd: perSecond(table, resOf(v, "720p"), secondsOf(v, "5")) }),
  };
}

function wanReference(family: "wan3" | "happy"): ToolModel {
  const happy = family === "happy";
  const max = happy ? 50 : 10;
  return {
    slug: happy ? "alibaba/happy-wan/reference-to-video" : "alibaba/wan-3.0/reference-to-video",
    label: happy ? "Happy Wan" : "Wan 3.0",
    note: happy ? "Alibaba's newest Wan from reference images, with sound. 2 to 45 seconds." : "Alibaba Wan 3.0 from reference images, with sound. 2 to 30 seconds.",
    fields: [
      referenceImages(max, `Up to ${max} images. Refer to them in the prompt as Image 1, Image 2 and so on.`),
      refPrompt(happy ? 25000 : 20000, "The dog in Image 1 runs along a beach at sunset, kicking up sand"),
      durations(happy ? ["2", "5", "10", "15", "30", "45"] : ["2", "5", "10", "15", "30"], "5"),
      shapes(),
      resolutions(["480p", "720p", "1080p"], "1080p"),
      soundToggle,
    ],
    build: (v) => ({ reference_image_urls: imagesOf(v), prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "1080p"), audio: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(happy ? HAPPY_WAN : WAN3, resOf(v, "1080p"), secondsOf(v, "5")) }),
  };
}

export const REFERENCE_TO_VIDEO_MODELS: ToolModel[] = [
  veoReference({ slug: "fal-ai/veo3.1/reference-to-video", label: "Veo 3.1", note: "Google's top Veo keeps your subject consistent, with sound. 8-second clips.", table: VEO }),
  klingReference({
    slug: "kling/v4/reference-to-video",
    label: "Kling 4.0",
    note: "Kuaishou's Kling 4.0 from up to 10 references. 720p to 4K, 3 to 15 seconds.",
    table: KLING4,
    durations: ["3", "5", "8", "10", "15"],
    resolutions: ["720p", "1080p", "4k"],
  }),
  seedanceReference("pro"),
  {
    slug: "blackforestlabs/flux-3.1/reference-to-video",
    label: "FLUX 3.1 Video",
    note: "Black Forest Labs from up to 8 references, with sound. 720p to 4K.",
    fields: [
      referenceImages(8, "Up to 8 images. Refer to them in the prompt as image 1, image 2 and so on."),
      refPrompt(2500, "The perfume bottle from image 1 rotates slowly on a marble pedestal, soft studio light"),
      durations(["5", "10"], "5"),
      shapes(),
      resolutions(["720p", "1080p", "1440p", "2160p"], "720p", fluxResolutionLabel),
    ],
    build: (v) => ({ image_urls: imagesOf(v), prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p") }),
    estimate: (v) => ({ usd: perSecond(FLUX_VIDEO_REFERENCE, resOf(v, "720p"), secondsOf(v, "5")) }),
  },
  {
    slug: "pixverse/v7/reference-to-video",
    label: "PixVerse V7",
    note: "PixVerse's newest model from up to 30 references, sound included. 3 to 60 seconds.",
    fields: [
      referenceImages(30, "Up to 30 images. Refer to them in the prompt as @image1, @image2 and so on."),
      refPrompt(20000, "@image1 dances in the rain on a neon street, @image2 watches from a doorway"),
      durations(["3", "5", "8", "10", "15", "30", "60"], "5"),
      shapes(),
      resolutions(["480p", "720p", "1080p", "2k"], "720p", (v) => (v === "2k" ? "2K" : v)),
      soundToggle,
    ],
    build: (v) => ({
      image_references: imagesOf(v).map((url, i) => ({ image_url: url, ref_name: `image${i + 1}` })),
      prompt: s(v.prompt),
      duration: secondsOf(v, "5"),
      aspect_ratio: s(v.aspect, "16:9"),
      resolution: resOf(v, "720p"),
      generate_audio_switch: soundOn(v),
    }),
    estimate: (v) => ({ usd: perSecond(PIXVERSE7, resOf(v, "720p"), secondsOf(v, "5")) }),
  },
  wanReference("happy"),
  wanReference("wan3"),
  {
    slug: "fal-ai/vidu/q4/reference-to-video",
    label: "Vidu Q4",
    note: "Vidu's newest model keeps up to 12 references consistent. 540p to 4K, 3 to 16 seconds.",
    fields: [
      referenceImages(12, "Up to 12 images. Refer to them in the prompt as [@reference_image_1], [@reference_image_2] and so on."),
      refPrompt(5000, "[@reference_image_1] pours coffee in a cozy cafe, steam rising, morning light"),
      durations(["3", "5", "8", "10", "16"], "5"),
      shapes(),
      resolutions(["540p", "720p", "1080p", "2K", "4K"], "720p"),
      soundToggle,
    ],
    build: (v) => ({ reference_image_urls: imagesOf(v), prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p"), audio: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(VIDU_Q4, resOf(v, "720p"), secondsOf(v, "5")) }),
  },
  {
    slug: "minimax/h3/reference-to-video",
    label: "MiniMax H3",
    note: "Up to 4K at a low price from up to 9 references, with sound. 5 to 15 seconds.",
    fields: [
      referenceImages(9, "Up to 9 images; the first 5 are included. Refer to them in the prompt as Image 1, Image 2 and so on."),
      refPrompt(50000, "The chef from Image 1 plates a dessert in a busy restaurant kitchen"),
      durations(["5", "10", "15"], "5"),
      shapes(),
      resolutions(["768P", "2K", "4K"], "2K", minimaxResolutionLabel),
    ],
    build: (v) => ({ reference_image_urls: imagesOf(v), prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "2K") }),
    estimate: (v) => ({
      usd: perSecond(MINIMAX_H3, resOf(v, "2K"), secondsOf(v, "5")) + Math.max(0, imagesOf(v).length - MINIMAX_H3_FREE_REFERENCES) * MINIMAX_H3_EXTRA_REFERENCE,
    }),
  },
  {
    slug: "xai/grok-imagine-video/v1.5/reference-to-video",
    label: "Grok Imagine 1.5",
    note: "xAI from up to 7 references, with sound. 480p or 720p, up to 15 seconds.",
    fields: [
      referenceImages(7, "Up to 7 images. Refer to them in the prompt as <IMAGE_0>, <IMAGE_1> and so on."),
      refPrompt(4096, "<IMAGE_0> walks a small dog through a snowy park, soft winter light"),
      durations(GROK_DURATIONS, "6"),
      shapes(),
      resolutions(["480p", "720p"], "480p"),
      soundToggle,
    ],
    build: (v) => ({ reference_image_urls: imagesOf(v), prompt: s(v.prompt), duration: secondsOf(v, "6"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "480p"), generate_audio: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(GROK, resOf(v, "480p"), secondsOf(v, "6")) + GROK_IMAGE_FEE * imageCount(v) }),
  },
  veoReference({
    slug: "fal-ai/veo3.1/fast/reference-to-video",
    label: "Veo 3.1 Fast",
    note: "Google Veo keeps your subject consistent, with sound. 8-second clips at 720p or 1080p.",
    table: VEO_FAST_REFERENCE,
  }),
  seedanceReference("flash"),
  klingReference({
    slug: "kling/v4/flash/reference-to-video",
    label: "Kling 4.0 Flash",
    note: "Fast, low-cost Kling from up to 10 references at 720p, 3 to 20 seconds.",
    table: KLING_FLASH,
    durations: ["3", "5", "8", "10", "15", "20"],
    resolutions: ["720p"],
  }),
];
