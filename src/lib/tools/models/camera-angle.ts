/**
 * Camera angle models: show the same subject from another viewpoint
 * (checked 2026-12-17). Angle ranges are the endpoint schemas' own bounds
 * (../fal-schemas). Prices are fal's documented rates
 * (https://fal.ai/models/<slug>/llms.txt, "## Pricing"):
 *   - Qwen Image Edit 2511 Multiple Angles: $0.035 per megapixel of output
 *     (per_megapixel row).
 *   - FLUX.2 Multiple Angles: $0.021 per processed megapixel. Its base model's
 *     page (fal-ai/flux-2/lora/edit) defines that as input plus output, with
 *     the input resized to 1 MP (per_usd row).
 * Both get an output size of at most 1 MP in the input's shape.
 */
import type { ToolField, ToolModel, Values } from "../fal-tools";
import { media, n, s } from "../field-helpers";
import { billedMegapixels, fitWithin } from "./image-shared";

const FLUX2_ANGLES_PER_MP = 0.021;
/** FLUX.2 resizes the input image to 1 MP before it is billed. */
const FLUX2_INPUT_MP = 1;

const photo = media("image", "Photo", ["image"]);
const turn: ToolField = { kind: "number", name: "turn", label: "Rotate (0 front, 90 right, 180 back)", min: 0, max: 360, step: 15, default: 45, unit: "°" };
const height = (min: number, max: number): ToolField => ({
  kind: "number",
  name: "height",
  label: min < 0 ? "Camera height (below 0 looks up, 90 from above)" : "Camera height (0 eye level, 60 from above)",
  min,
  max,
  step: 5,
  default: 0,
  unit: "°",
});
const zoom: ToolField = { kind: "number", name: "zoom", label: "Distance (0 wide, 10 close-up)", min: 0, max: 10, step: 1, default: 5 };

const angles = (v: Values) => ({ horizontal_angle: n(v.turn, 45), vertical_angle: n(v.height, 0), zoom: n(v.zoom, 5) });

export const CAMERA_ANGLE_MODELS: ToolModel[] = [
  {
    slug: "fal-ai/qwen-image-edit-2511-multiple-angles",
    label: "Qwen Multiple Angles",
    note: "Turn the camera all the way around, from a low angle up to a bird's-eye view.",
    fields: [photo, turn, height(-30, 90), zoom],
    build: (v, m) => ({ image_urls: [s(v.image)], ...angles(v), image_size: fitWithin(m.mediaFrames?.image), num_images: 1, output_format: "png" }),
    estimate: (_v, m) => ({ megapixels: billedMegapixels(fitWithin(m.mediaFrames?.image)), numImages: 1 }),
  },
  {
    slug: "fal-ai/flux-2-lora-gallery/multiple-angles",
    label: "FLUX.2 Multiple Angles",
    note: "Black Forest Labs' FLUX.2 with a camera-angle LoRA. Eye level up to a high angle.",
    fields: [photo, turn, height(0, 60), zoom],
    build: (v, m) => ({ image_urls: [s(v.image)], ...angles(v), image_size: fitWithin(m.mediaFrames?.image), num_images: 1, output_format: "png" }),
    estimate: (_v, m) => ({ usd: FLUX2_ANGLES_PER_MP * (FLUX2_INPUT_MP + billedMegapixels(fitWithin(m.mediaFrames?.image))) }),
  },
];
