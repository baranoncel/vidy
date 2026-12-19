import { FAL_TOOLS, getToolModel } from "@/lib/tools/fal-tools";
import type { ToolRunner } from "./tools/types";
import { generatorPath } from "@/lib/tools/generator";
import { prefillQuery } from "@/lib/tools/prefill";
import { TEMPLATE_MEDIA } from "./template-media";
import { CATALOG_MEDIA } from "./template-catalog";
import { republished, SHOWCASE_CDN } from "./showcase-cdn";

/**
 * Real generations made with vidy's own tools (2026-12-16), published to the
 * CDN by scripts/publish-showcase.ts. Prompt and settings are exactly what was
 * sent, so "Use this prompt" reproduces the run. Never add an item that was
 * not made this way.
 */

export { SHOWCASE_CDN } from "./showcase-cdn";
export const SHOWCASE_DATE = "2026-12-16";

export type Settings = Record<string, string | number | boolean>;

export interface ShowcaseItem {
  id: string;
  kind: "video" | "image";
  /** A short, literal description of what is on screen. */
  title: string;
  /** fal tool id the run used. */
  toolId: string;
  /** Public tool page slug. */
  toolSlug: string;
  model: string;
  prompt: string;
  settings: Settings;
  /** The showcase image this run started from (image to video, edits, cut-outs). */
  from?: string;
  /** All input images, in order, when there is more than one. */
  inputs?: string[];
  width: number;
  height: number;
  seconds?: number;
  /** The file has an audible soundtrack (checked with ffmpeg volumedetect, not assumed from the model). */
  sound?: boolean;
  /**
   * Files republished after the first publish. CDN keys are never overwritten, so a new poster
   * frame, a cropped clip or a re-run goes to a new key and is named here; the rest keep their
   * default showcase/<id>/ paths.
   */
  files?: Partial<ShowcaseFiles>;
  /**
   * The run started from a copy of another item made with ffmpeg (a downscaled, recompressed
   * copy for an upscaler), not from that item itself. `still` is a frame of the exact file sent.
   */
  fromCopy?: { of: string; still: string; width: number; height: number };
}

export interface ShowcaseFiles {
  video: string;
  preview: string;
  poster: string;
  image: string;
  thumb: string;
}

export const SHOWCASE: ShowcaseItem[] = [
  {
    id: "kling4-neon-street",
    kind: "video",
    title: "Neon street in the rain at night",
    toolId: "text-to-video",
    toolSlug: "text-to-video",
    model: "kling/v4/text-to-video",
    prompt: "A slow cinematic dolly shot through a rain-soaked neon street in Tokyo at night, glowing signs reflecting on the wet asphalt, light steam rising from a food stall, a cyclist with an umbrella passes by",
    settings: { duration: "5", aspect: "16:9", resolution: "720p" },
    width: 1280,
    height: 720,
    seconds: 5,
    sound: true,
  },
  {
    id: "seedance-chef-pancake",
    kind: "video",
    title: "Chef flipping a pancake in a sunlit kitchen",
    toolId: "text-to-video",
    toolSlug: "text-to-video",
    model: "bytedance/seedance-2.5/flash/text-to-video",
    prompt: "A chef in a sunlit rustic kitchen flips a golden pancake high into the air and catches it in the pan, the camera slowly circles around her, flour dust in the light, she laughs",
    settings: { duration: "5", aspect: "16:9", resolution: "720p", audio: true },
    width: 1280,
    height: 720,
    seconds: 5,
    sound: true,
  },
  {
    id: "minimax-forest-sunrise",
    kind: "video",
    title: "Aerial shot over a misty forest at sunrise",
    toolId: "text-to-video",
    toolSlug: "text-to-video",
    model: "minimax/h3/text-to-video",
    prompt: "Aerial drone shot gliding over a misty pine forest at sunrise, golden light breaking through the fog, a winding river below, slow forward motion",
    settings: { duration: "5", aspect: "16:9", resolution: "768P" },
    width: 1280,
    height: 732,
    seconds: 5,
    sound: true,
  },
  {
    id: "grok-retriever-surf",
    kind: "video",
    title: "Golden retriever surfing a wave",
    toolId: "text-to-video",
    toolSlug: "text-to-video",
    model: "xai/grok-imagine-video/v1.5/text-to-video",
    prompt: "A golden retriever riding a small surfboard on a turquoise wave, slow motion, sunlit spray, the dog looks happy, shot from the water at board level",
    settings: { duration: "6", aspect: "16:9", resolution: "720p", audio: true },
    width: 1280,
    height: 720,
    seconds: 6,
    sound: true,
  },
  {
    id: "flux-ink-bloom",
    kind: "video",
    title: "Blue and gold ink blooming in water",
    toolId: "text-to-video",
    toolSlug: "text-to-video",
    model: "blackforestlabs/flux-3.1/text-to-video",
    prompt: "Macro shot of ink drops falling into clear water and blooming into swirling clouds of deep blue and gold, studio lighting on black, slow motion",
    settings: { duration: "5", aspect: "16:9", resolution: "720p" },
    width: 1280,
    height: 704,
    seconds: 5,
    sound: true,
    // The first frame was nearly black; poster-v2 is a later frame of the same clip (2026-12-19).
    files: { poster: `${SHOWCASE_CDN}/flux-ink-bloom/poster-v2.jpg` },
  },
  {
    id: "flux-perfume-bottle",
    kind: "image",
    title: "Perfume bottle on wet volcanic stone",
    toolId: "ai-image-generator",
    toolSlug: "ai-image-generator",
    model: "blackforestlabs/flux-3.1/text-to-image",
    prompt: "Luxury product photo of a frosted glass perfume bottle with a brass cap standing on wet black volcanic stone, water droplets, dramatic warm rim light, dark moody background, 85mm macro, ultra detailed",
    settings: { aspect: "1:1", resolution: "1k" },
    width: 1024,
    height: 1024,
  },
  {
    id: "flux-raincoat-tokyo",
    kind: "image",
    title: "Woman in a yellow raincoat on a neon street",
    toolId: "ai-image-generator",
    toolSlug: "ai-image-generator",
    model: "blackforestlabs/flux-3.1/text-to-image",
    prompt: "Cinematic portrait of a young woman in a bright yellow raincoat standing on a neon-lit Tokyo side street at night, rain falling, reflections on wet asphalt, shallow depth of field, 35mm film look",
    settings: { aspect: "16:9", resolution: "1k" },
    width: 1360,
    height: 768,
  },
  {
    id: "seedream-bookshop-cat",
    kind: "image",
    title: "Cat asleep in a bookshop window at dusk",
    toolId: "ai-image-generator",
    toolSlug: "ai-image-generator",
    model: "bytedance/seedream/v5.5/text-to-image",
    prompt: "A cozy old bookshop window at dusk, warm golden light inside, rain on the glass, a ginger cat sleeping on a stack of books on the sill, cinematic, highly detailed",
    settings: { aspect: "16:9", quality: "standard", count: 1 },
    width: 1600,
    height: 900,
  },
  {
    id: "seedream-astronaut-sunflowers",
    kind: "image",
    title: "Astronaut in a field of sunflowers",
    toolId: "ai-image-generator",
    toolSlug: "ai-image-generator",
    model: "bytedance/seedream/v5.5/text-to-image",
    prompt: "An astronaut in a white suit walking through a vast field of giant sunflowers at golden hour, soft haze, epic wide shot, cinematic color grade",
    settings: { aspect: "9:16", quality: "standard", count: 1 },
    width: 1152,
    height: 2048,
  },
  {
    id: "kling4-perfume-push-in",
    kind: "video",
    title: "Camera pushes in on the perfume bottle",
    toolId: "image-to-video",
    toolSlug: "image-to-video",
    model: "kling/v4/image-to-video",
    prompt: "The camera slowly pushes in as water droplets roll down the bottle and a soft mist drifts across the stone",
    settings: { duration: "5", resolution: "720p" },
    from: "flux-perfume-bottle",
    width: 940,
    height: 940,
    seconds: 5,
    sound: true,
  },
  {
    id: "seedance-raincoat-smile",
    kind: "video",
    title: "She turns to the camera in the rain",
    toolId: "image-to-video",
    toolSlug: "image-to-video",
    model: "bytedance/seedance-2.5/image-to-video",
    prompt: "She turns toward the camera and smiles as the rain keeps falling and the neon signs flicker",
    settings: { duration: "5", resolution: "480p", audio: true },
    from: "flux-raincoat-tokyo",
    width: 852,
    height: 480,
    seconds: 5,
    sound: true,
  },
  {
    id: "minimax-bookshop-rain",
    kind: "video",
    title: "The bookshop cat wakes up",
    toolId: "image-to-video",
    toolSlug: "image-to-video",
    model: "minimax/h3/image-to-video",
    prompt: "Rain streams down the window, the cat slowly wakes, stretches and looks outside, the camera gently pushes in",
    settings: { duration: "5", resolution: "768P" },
    from: "seedream-bookshop-cat",
    width: 1280,
    height: 720,
    seconds: 5,
    sound: true,
  },
  {
    id: "grok-astronaut-walk",
    kind: "video",
    title: "The astronaut walks through the sunflowers",
    toolId: "image-to-video",
    toolSlug: "image-to-video",
    model: "xai/grok-imagine-video/v1.5/image-to-video",
    prompt: "The astronaut slowly walks forward through the sunflowers, petals drifting in the warm breeze, the camera tracks backward",
    settings: { duration: "6", resolution: "720p", audio: true },
    from: "seedream-astronaut-sunflowers",
    width: 720,
    height: 1264,
    seconds: 6,
    sound: true,
  },
  {
    id: "flux-edit-perfume-marble",
    kind: "image",
    title: "The same bottle moved to a marble bathroom",
    toolId: "ai-image-editor",
    toolSlug: "ai-image-editor",
    model: "blackforestlabs/flux-3.1/edit-image",
    prompt: "Place the same perfume bottle on a sunlit white marble bathroom counter with soft morning light and a eucalyptus sprig, keep the bottle exactly the same",
    settings: { resolution: "1k" },
    from: "flux-perfume-bottle",
    width: 1024,
    height: 1024,
  },
  {
    id: "seedream-edit-bookshop-snow",
    kind: "image",
    title: "The bookshop turned into a snowy evening",
    toolId: "ai-image-editor",
    toolSlug: "ai-image-editor",
    model: "bytedance/seedream/v5.5/edit",
    prompt: "Turn the scene into a snowy winter evening with fairy lights in the window, keep the cat and the books",
    settings: { aspect: "16:9", quality: "standard" },
    from: "seedream-bookshop-cat",
    width: 1600,
    height: 900,
  },
  {
    id: "rmbg3-raincoat-cutout",
    kind: "image",
    title: "The raincoat portrait cut out",
    toolId: "background-remover",
    toolSlug: "background-remover",
    model: "bria/rmbg-3",
    prompt: "",
    settings: {},
    from: "flux-raincoat-tokyo",
    width: 1360,
    height: 768,
  },
  {
    // Re-run 2026-12-17 from a soft, recompressed 480x270 copy (ffmpeg, CRF 30) so the input really is low quality.
    id: "topaz-upscale-neon-street",
    kind: "video",
    title: "A blurry 480x270 copy of the neon street clip, upscaled 2x to 960x540",
    toolId: "video-upscaler",
    toolSlug: "video-upscaler",
    model: "topaz/upscale/video/precision",
    prompt: "",
    settings: {},
    fromCopy: { of: "kling4-neon-street", still: republished("topaz-upscale-neon-street", "input-v2.jpg"), width: 480, height: 270 },
    width: 960,
    height: 540,
    seconds: 3,
    sound: false,
    files: {
      video: republished("topaz-upscale-neon-street", "video-v2.mp4"),
      preview: republished("topaz-upscale-neon-street", "preview-v2.mp4"),
      poster: republished("topaz-upscale-neon-street", "poster-v2.jpg"),
    },
  },
  {
    id: "birefnet-cutout-maya",
    kind: "video",
    title: "The talking portrait cut out, shown on a solid color",
    toolId: "video-background-remover",
    toolSlug: "video-background-remover",
    model: "fal-ai/birefnet/v2/video",
    prompt: "",
    settings: {},
    from: "kling-avatar-maya",
    width: 720,
    height: 1264,
    seconds: 3,
    sound: false,
  },
  {
    id: "fibo-relight-maya-sunrise",
    kind: "image",
    title: "The portrait relit with warm sunrise light from the side",
    toolId: "relight-photo",
    toolSlug: "relight-photo",
    model: "bria/fibo-edit/relight",
    prompt: "",
    settings: { direction: "side", light: "sunrise light" },
    from: "src-maya-portrait",
    width: 768,
    height: 1360,
  },
  {
    id: "qwen-angle-sneaker-above",
    kind: "image",
    title: "The sneaker packshot turned 45 degrees and seen from above",
    toolId: "change-photo-angle",
    toolSlug: "change-photo-angle",
    model: "fal-ai/qwen-image-edit-2511-multiple-angles",
    prompt: "",
    settings: { turn: 45, height: 30, zoom: 5 },
    from: "tpl-studio-packshot",
    width: 992,
    height: 992,
  },
  {
    id: "src-maya-portrait",
    kind: "image",
    title: "Woman in a cream sweater facing the camera",
    toolId: "ai-image-generator",
    toolSlug: "ai-image-generator",
    model: "blackforestlabs/flux-3.1/fast/text-to-image",
    prompt: "Natural photo of a smiling woman in her early 30s with shoulder-length dark hair and a cream sweater, facing the camera, head and shoulders, soft window light, plain warm gray wall behind her, sharp focus",
    settings: { aspect: "9:16", resolution: "1k" },
    width: 768,
    height: 1360,
  },
  {
    id: "maya-talking-clip",
    kind: "video",
    title: "The portrait moves and talks to the camera",
    toolId: "image-to-video",
    toolSlug: "image-to-video",
    model: "kling/v4/flash/image-to-video",
    prompt: "She talks to the camera in a relaxed way with small natural head movements and blinks, the camera stays still",
    settings: { duration: "5" },
    from: "src-maya-portrait",
    width: 720,
    height: 1276,
    seconds: 5,
    sound: true,
  },
  {
    id: "kling-avatar-maya",
    kind: "video",
    title: "The portrait speaks a voiceover made with text to speech",
    toolId: "talking-avatar",
    toolSlug: "talking-avatar",
    model: "fal-ai/kling-video/ai-avatar/v2/standard",
    prompt: "Friendly and natural, looks at the camera",
    settings: {},
    from: "src-maya-portrait",
    width: 720,
    height: 1264,
    seconds: 7,
    sound: true,
  },
  {
    id: "sync-lipsync-maya",
    kind: "video",
    title: "The talking clip re-synced to a new voiceover",
    toolId: "lip-sync",
    toolSlug: "lip-sync",
    model: "fal-ai/sync-lipsync/v2",
    prompt: "",
    settings: { mode: "loop" },
    width: 720,
    height: 1276,
    seconds: 7,
    sound: true,
  },
];

/** Every published item: the curated showcase plus template previews and their inputs. */
export const ALL_MEDIA: ShowcaseItem[] = [...SHOWCASE, ...TEMPLATE_MEDIA, ...CATALOG_MEDIA];

const BY_ID = new Map(ALL_MEDIA.map((s) => [s.id, s]));

export function showcaseItem(id: string): ShowcaseItem {
  const item = BY_ID.get(id);
  if (!item) throw new Error(`unknown showcase item ${id}`);
  return item;
}

export function showcaseFor(toolId: string): ShowcaseItem[] {
  return SHOWCASE.filter((s) => s.toolId === toolId);
}

/**
 * Results to show for a tool page: its hand-picked examples, else up to
 * `limit` template previews made with it. A builder shows the templates made
 * from its own prompts.
 */
export function toolExamples(runner: ToolRunner, pageSlug: string, limit = 6): ShowcaseItem[] {
  if (runner.kind === "builder") return ALL_MEDIA.filter((x) => x.id.startsWith(`t-${runner.preset}-`)).slice(0, limit + 1);
  if (runner.kind !== "fal") return [];
  const own = showcaseFor(runner.toolId);
  if (own.length) return own;
  return ALL_MEDIA.filter((x) => x.id.startsWith("t-") && x.toolSlug === pageSlug).slice(0, limit);
}

export function showcaseMedia(item: ShowcaseItem) {
  const base = `${SHOWCASE_CDN}/${item.id}`;
  const own = item.files ?? {};
  return item.kind === "video"
    ? { video: own.video ?? `${base}/video.mp4`, preview: own.preview ?? `${base}/preview.mp4`, poster: own.poster ?? `${base}/poster.jpg` }
    : { image: own.image ?? `${base}/image.webp`, thumb: own.thumb ?? `${base}/thumb.webp` };
}

/** A still picture of any item: the poster of a video, the thumbnail of an image. */
export function showcaseStill(item: ShowcaseItem): string {
  const media = showcaseMedia(item);
  return media.poster ?? media.thumb!;
}

export function showcaseModelLabel(item: ShowcaseItem): string {
  return getToolModel(FAL_TOOLS[item.toolId], item.model).label;
}

/** Opens the same tool with the same model, prompt and settings. */
export function showcaseHref(item: ShowcaseItem): string {
  return `${generatorPath(item.toolId) ?? `/app/tools/${item.toolSlug}`}?${prefillQuery(item.model, item.prompt ? { ...item.settings, prompt: item.prompt } : item.settings)}`;
}
