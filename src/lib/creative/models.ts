import type { Values } from "@/lib/tools/fal-tools";

/**
 * The models the creative agent may choose from, one entry per look. The
 * planner picks an id per item from what the brief needs; the run spec turns
 * it into a real tool model. Only models already on the image and video tools
 * (tested and priced) belong here.
 */
export interface CreativeModelChoice {
  id: string;
  kind: "image" | "video";
  /** The name shown on the card. */
  label: string;
  /** What it is best at, read by the planner and shown to the user. */
  bestFor: string;
  /** The text-to-image (or image-to-video) model. */
  slug: string;
  /** For images: the model used when the user attached reference images. Falls back to the default edit model. */
  editSlug?: string;
  /** Settings beyond prompt, image and shape. Keys the model has no field for are dropped. */
  preset: Values;
}

export const CREATIVE_MODELS: readonly CreativeModelChoice[] = [
  {
    id: "nano-banana-pro",
    kind: "image",
    label: "Nano Banana Pro",
    bestFor: "All-round default: product shots, lifestyle scenes and layouts with a little text. Keeps a product identical across images.",
    slug: "fal-ai/nano-banana-pro",
    editSlug: "fal-ai/nano-banana-pro/edit",
    preset: { resolution: "2K", count: 1 },
  },
  {
    id: "ideogram",
    kind: "image",
    label: "Ideogram 4.6",
    bestFor: "Posters, ads, thumbnails and covers where a headline or lettering must be spelled right.",
    slug: "ideogram/v4.6",
    editSlug: "ideogram/v4.6/edit",
    preset: { size: "2k", quality: "medium", count: 1 },
  },
  {
    id: "flux",
    kind: "image",
    label: "FLUX 3.1",
    bestFor: "Photoreal people, fashion and cinematic stills with fine detail.",
    slug: "blackforestlabs/flux-3.1/text-to-image",
    preset: { resolution: "2k" },
  },
  {
    id: "krea",
    kind: "image",
    label: "Krea 3",
    bestFor: "Natural, candid photography: real skin, soft daylight, UGC and creator-style shots.",
    slug: "krea/v3/text-to-image",
    editSlug: "krea/v3/edit",
    preset: { size: "2k" },
  },
  {
    id: "seedream",
    kind: "image",
    label: "Seedream 5.5",
    bestFor: "Bold color, illustration, anime, 3D and stylized art.",
    slug: "bytedance/seedream/v5.5/text-to-image",
    editSlug: "bytedance/seedream/v5.5/edit",
    preset: { quality: "standard", count: 1 },
  },
  {
    id: "recraft",
    kind: "image",
    label: "Recraft 4.1 Pro",
    bestFor: "Flat, design-led brand graphics, icons, patterns and print layouts.",
    slug: "fal-ai/recraft/v4.1/pro/text-to-image",
    preset: {},
  },
  {
    id: "kling-flash",
    kind: "video",
    label: "Kling 4.0 Flash",
    bestFor: "Default for social clips: simple motion and camera moves, fast and low cost, with sound.",
    slug: "kling/v4/flash/image-to-video",
    preset: { duration: "5" },
  },
  {
    id: "kling",
    kind: "video",
    label: "Kling 4.0",
    bestFor: "Fast action, product spins and complex camera moves in sharp 1080p.",
    slug: "kling/v4/image-to-video",
    preset: { duration: "5", resolution: "1080p" },
  },
  {
    id: "veo-fast",
    kind: "video",
    label: "Veo 3.1 Fast",
    bestFor: "A person speaking to camera, or scenes that need realistic dialogue and sound.",
    slug: "fal-ai/veo3.1/fast/image-to-video",
    preset: { duration: "6s", audio: true },
  },
  {
    id: "seedance",
    kind: "video",
    label: "Seedance 2.5",
    bestFor: "Natural human motion: lifestyle, dance, hands using a product, with sound.",
    slug: "bytedance/seedance-2.5/image-to-video",
    preset: { duration: "5", resolution: "720p", audio: true },
  },
  {
    id: "ray",
    kind: "video",
    label: "Luma Ray 3.2",
    bestFor: "Moody, cinematic camera moves for brand films. No sound.",
    slug: "luma/agent/ray/v3.2/image-to-video",
    preset: { resolution: "720p" },
  },
];

export const DEFAULT_IMAGE_MODEL = "nano-banana-pro";
export const DEFAULT_VIDEO_MODEL = "kling-flash";
/** Used with reference images when the chosen image model has no edit model. */
export const DEFAULT_EDIT_SLUG = "fal-ai/nano-banana-pro/edit";

export const CREATIVE_MODEL_IDS = CREATIVE_MODELS.map((m) => m.id);

/** The choice for an item: its own if it fits the kind, else the default for that kind. */
export function creativeModel(kind: "image" | "video", id: string | undefined): CreativeModelChoice {
  const found = CREATIVE_MODELS.find((m) => m.id === id && m.kind === kind);
  const fallback = kind === "video" ? DEFAULT_VIDEO_MODEL : DEFAULT_IMAGE_MODEL;
  return found ?? CREATIVE_MODELS.find((m) => m.id === fallback)!;
}

export const creativeModelsFor = (kind: "image" | "video") => CREATIVE_MODELS.filter((m) => m.kind === kind);
