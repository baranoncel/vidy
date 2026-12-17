/**
 * Swap a person, an object or the background in a video for the one in an
 * image (PixVerse Swap). Price from https://fal.ai/models/fal-ai/pixverse/swap/llms.txt,
 * "## Pricing", checked 2026-12-17; the DB row is per_usd at 1.0.
 */
import type { ToolModel } from "../fal-tools";
import { b, media, s } from "../field-helpers";
import { resOf, resolutions } from "./video-shared";
import { sourceVideo, videoCheck, videoSeconds } from "./video-input";

/**
 * "For 5s video your request will cost $0.15 for 360p and 540p, $0.20 for
 * 720p ... If input video duration is greater than 5 s the cost will double."
 * 1080p is listed but the schema does not accept it.
 */
export const PIXVERSE_SWAP_5S: Record<string, number> = { "360p": 0.15, "540p": 0.15, "720p": 0.2 };
export const PIXVERSE_SWAP_BASE_SECONDS = 5;
/**
 * fal states the price only up to "double" for inputs over 5 s, so clips are
 * limited to 10 s, where that price is the plain reading.
 */
export const PIXVERSE_SWAP_MAX_SECONDS = 10;

export function pixverseSwapUsd(resolution: string, inputSeconds: number): number {
  const base = PIXVERSE_SWAP_5S[resolution] ?? Math.max(...Object.values(PIXVERSE_SWAP_5S));
  return inputSeconds > PIXVERSE_SWAP_BASE_SECONDS ? base * 2 : base;
}

const MODES = [
  { value: "person", label: "A person" },
  { value: "object", label: "An object" },
  { value: "background", label: "The background" },
] as const;

const pixverseSwap: ToolModel = {
  slug: "fal-ai/pixverse/swap",
  label: "PixVerse Swap",
  note: "Replaces a person, an object or the background, matched from the first frame. Clips up to 10 seconds, up to 720p.",
  fields: [
    sourceVideo("Video", "Up to 10 seconds. The swap is matched from the first frame."),
    { kind: "select", name: "mode", label: "What to replace", options: MODES, default: "person" },
    media("image", "Replacement image", ["image"], { hint: "A photo of the new person, object or background." }),
    resolutions(["360p", "540p", "720p"], "720p"),
    { kind: "toggle", name: "keep", label: "Keep the original sound", default: true },
  ],
  build: (v) => ({ video_url: s(v.video), image_url: s(v.image), mode: s(v.mode, "person"), resolution: resOf(v, "720p"), original_sound_switch: b(v.keep, true) }),
  estimate: (v, m) => ({ usd: pixverseSwapUsd(resOf(v, "720p"), videoSeconds(m)) }),
  check: videoCheck({ maxSeconds: PIXVERSE_SWAP_MAX_SECONDS }),
};

export const VIDEO_SWAP_MODELS: ToolModel[] = [pixverseSwap];
