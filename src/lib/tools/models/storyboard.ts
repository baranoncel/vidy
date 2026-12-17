/**
 * AI storyboard: nine shots drawn as one 3 by 3 sheet in a single Nano Banana
 * Pro run, so faces, outfits, props and places stay the same from panel to
 * panel. The sheet is cut into nine frames in the browser. With reference
 * photos (a character, a product, a place) the edit endpoint draws from them.
 * Prices are Nano Banana Pro's own: $0.15 per image at 1K and 2K, $0.30 at 4K.
 */
import type { ToolModel } from "../fal-tools";
import { list, media, prompt, rate, s, select } from "../field-helpers";
import { NANO_PRO } from "./image-shared";

export const STORYBOARD_ASPECTS = ["16:9", "9:16", "1:1"] as const;
export type StoryboardAspect = (typeof STORYBOARD_ASPECTS)[number];
export const STORYBOARD_SHOTS = 9;
export const MAX_REFERENCES = 6;

const sheetPrompt = prompt({ maxLength: 12000, rows: 8, label: "Storyboard prompt" });
const aspect = select("aspect", "Panel shape", STORYBOARD_ASPECTS, "16:9");
const resolution = select("resolution", "Quality", ["2K", "4K"], "2K");
const references = media("images", "References", ["image"], { multiple: MAX_REFERENCES, hint: "Characters, a product or a place to keep in every panel" });

export const STORYBOARD_MODELS: ToolModel[] = [
  {
    slug: "fal-ai/nano-banana-pro",
    label: "Nano Banana Pro",
    note: "Draws all nine panels in one image, so the cast stays the same.",
    fields: [sheetPrompt, aspect, resolution],
    build: (v) => ({ prompt: s(v.prompt), aspect_ratio: s(v.aspect, "16:9"), resolution: s(v.resolution, "2K"), num_images: 1, output_format: "png", enable_web_search: false }),
    estimate: (v) => ({ usd: rate(NANO_PRO, s(v.resolution, "2K")) }),
  },
  {
    slug: "fal-ai/nano-banana-pro/edit",
    label: "Nano Banana Pro with references",
    note: "Draws every panel from your reference photos.",
    fields: [references, sheetPrompt, aspect, resolution],
    build: (v) => ({
      prompt: s(v.prompt),
      image_urls: list(v.images),
      aspect_ratio: s(v.aspect, "16:9"),
      resolution: s(v.resolution, "2K"),
      num_images: 1,
      output_format: "png",
      enable_web_search: false,
    }),
    estimate: (v) => ({ usd: rate(NANO_PRO, s(v.resolution, "2K")) }),
  },
];

export const STORYBOARD_STYLES = [
  { id: "cinematic", label: "Cinematic", words: "cinematic film stills, natural light, shallow depth of field, color graded" },
  { id: "photo", label: "Photoreal", words: "photorealistic, documentary photography, true-to-life detail" },
  { id: "animation", label: "3D animation", words: "polished 3D animated feature film look, soft global illumination, expressive characters" },
  { id: "anime", label: "Anime", words: "hand-drawn anime cels, clean line art, painted backgrounds" },
  { id: "comic", label: "Comic", words: "graphic novel panels, bold ink lines, flat color" },
  { id: "sketch", label: "Pencil sketch", words: "rough pencil storyboard sketches, gray shading, loose lines" },
] as const;
export type StoryboardStyleId = (typeof STORYBOARD_STYLES)[number]["id"];

export interface StoryboardShot {
  /** What happens in the panel, in plain words. */
  action: string;
  /** Framing and camera, e.g. "wide shot, low angle". */
  camera: string;
}

/**
 * The one prompt that draws the whole sheet. The layout rules come first and
 * are repeated in words the model follows: equal panels, reading order, thin
 * gutters, no lettering.
 */
export function storyboardPrompt(input: { shots: StoryboardShot[]; cast: string; style: StoryboardStyleId; aspect: StoryboardAspect; references: number }): string {
  const style = STORYBOARD_STYLES.find((x) => x.id === input.style) ?? STORYBOARD_STYLES[0];
  const lines = [
    `One storyboard sheet: a 3 by 3 grid of nine equal panels, each with a ${input.aspect} shape, read left to right and top to bottom.`,
    "Thin, straight white gutters of the same width separate the panels. No text, captions, numbers, speech bubbles or logos anywhere.",
    `Look: ${style.words}. The same look in every panel.`,
    "Keep every person, outfit, hairstyle, prop, vehicle and place exactly the same from panel to panel.",
  ];
  if (input.cast.trim()) lines.push(`Cast and setting: ${input.cast.trim()}`);
  if (input.references > 0) lines.push("Use the people, products and places in the reference images exactly as they look, in every panel where they appear.");
  input.shots.slice(0, STORYBOARD_SHOTS).forEach((shot, i) => {
    lines.push(`Panel ${i + 1}: ${shot.camera.trim() ? `${shot.camera.trim()}. ` : ""}${shot.action.trim()}`);
  });
  return lines.join("\n");
}
