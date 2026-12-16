/**
 * Shared pieces of the video model contracts: fal's documented price tables
 * and the fields every video method reuses. Prices are fal's list prices,
 * copied from each model page (https://fal.ai/models/<slug>/llms.txt,
 * "## Pricing", checked 2026-12-16); temporary promotions are not passed
 * through. The DB row for each slug is per_usd at 1.0, so an estimate's usd
 * is the whole fal price.
 */
import type { MediaFrame, ToolField, Values } from "../fal-tools";
import { b, media, prompt, rate, s, select } from "../field-helpers";

/* Field values ------------------------------------------------------------ */

export const secondsOf = (v: Values, d: string): number => Number(s(v.duration, d));
export const sec = (x: string): string => `${x.replace("s", "")} s`;
export const resOf = (v: Values, d: string): string => s(v.resolution, d);
export const soundOn = (v: Values): boolean => b(v.audio, true);
/** Prompt is optional on some endpoints: send it only when the user wrote one. */
export const optionalPrompt = (v: Values): { prompt?: string } => (s(v.prompt) ? { prompt: s(v.prompt) } : {});

/* Fields ------------------------------------------------------------------ */

export const soundToggle: ToolField = { kind: "toggle", name: "audio", label: "Generate sound", default: true, hint: "Adds matching ambient sound and dialogue." };
export const durations = (values: readonly string[], def: string): ToolField => select("duration", "Length", values, def, sec);
export const resolutions = (values: readonly string[], def: string, labelOf?: (v: string) => string): ToolField => select("resolution", "Quality", values, def, labelOf);
export const shapes = (values: readonly string[] = ["16:9", "9:16", "1:1"], def = "16:9"): ToolField => select("aspect", "Shape", values, def);
export const upper = (v: string): string => v.toUpperCase();

export const startImage = media("image", "Start image", ["image"]);
export const firstFrame = media("image", "First frame", ["image"]);
export const lastFrame = media("end", "Last frame", ["image"]);
export const referenceImages = (max: number, hint: string): ToolField =>
  media("images", "Reference images", ["image"], { multiple: max, hint });

export const motionPrompt = (o: { required?: boolean; maxLength?: number; placeholder?: string } = {}): ToolField =>
  prompt({
    required: o.required ?? true,
    label: o.required === false ? "Motion (optional)" : "Motion",
    rows: 3,
    maxLength: o.maxLength ?? 2500,
    placeholder: o.placeholder ?? "She turns toward the camera and smiles",
  });
export const transitionPrompt = (o: { required?: boolean; maxLength?: number } = {}): ToolField =>
  prompt({
    required: o.required ?? true,
    label: o.required === false ? "What happens in between (optional)" : "What happens in between",
    rows: 3,
    maxLength: o.maxLength ?? 2500,
    placeholder: "The flower bud slowly opens into full bloom as the light warms",
  });
export const scenePrompt = (o: { maxLength?: number; placeholder: string; required?: boolean }): ToolField =>
  prompt({ maxLength: o.maxLength ?? 2500, placeholder: o.placeholder, required: o.required ?? true, rows: 4 });

/* Price tables (USD per second unless noted) ------------------------------ */

/** Kling 4.5 Preview: $0.049/s at 480p (Draft Mode), $0.197/s at 1080p. */
export const KLING45: Record<string, number> = { "480p": 0.049, "1080p": 0.197 };
/** Kling 4.0: $0.157/s at 720p, $0.235/s at 1080p, $0.549/s at 4K (SDR; HDR is never sent). Reference-to-video without video input uses the same rates. */
export const KLING4: Record<string, number> = { "720p": 0.157, "1080p": 0.235, "4k": 0.549 };
/** Kling 4.0 Flash: $0.094/s at 720p (reference-to-video without video references too). */
export const KLING_FLASH: Record<string, number> = { "720p": 0.094 };

/**
 * Veo 3.1: $0.20/s without audio or $0.40/s with audio at 720p or 1080p; at 4K
 * $0.40/s without audio, $0.60/s with. [silent, with audio].
 */
export const VEO: Record<string, readonly [number, number]> = { "720p": [0.2, 0.4], "1080p": [0.2, 0.4], "4k": [0.4, 0.6] };
/** Veo 3.1 Fast: $0.10/s without audio, $0.15/s with audio at 720p or 1080p; at 4K $0.30/s without, $0.35/s with. */
export const VEO_FAST: Record<string, readonly [number, number]> = { "720p": [0.1, 0.15], "1080p": [0.1, 0.15], "4k": [0.3, 0.35] };
/** Veo 3.1 Fast reference-to-video documents only "$0.10 (audio off) or $0.15 (audio on)", so it is offered at 720p and 1080p only. */
export const VEO_FAST_REFERENCE: Record<string, readonly [number, number]> = { "720p": [0.1, 0.15], "1080p": [0.1, 0.15] };
/** Veo 3.1 Lite: $0.03/s at 720p without audio, $0.05/s with; $0.05/s at 1080p without audio, $0.08/s with. */
export const VEO_LITE: Record<string, readonly [number, number]> = { "720p": [0.03, 0.05], "1080p": [0.05, 0.08] };

/**
 * fal-ai/veo3.1 and fal-ai/veo3.1/image-to-video predate the per_usd rows:
 * their DB rows are per_second at $0.40 (720p with audio), which the old
 * feature API also uses. Their estimates bill seconds scaled to that row, so
 * every tier above stays exact.
 */
export const VEO_LEGACY_ROW_USD_PER_SECOND = 0.4;

/** Per-second rate from a [silent, with audio] table; an unknown resolution prices at the top tier. */
export function audioRate(table: Record<string, readonly [number, number]>, res: string, sound: boolean): number {
  const row = table[res] ?? Object.values(table).reduce((a, r) => (r[1] > a[1] ? r : a));
  return sound ? row[1] : row[0];
}

/** MiniMax H3: $0.05/s at 480p, $0.06/s at 768p, $0.13/s at 2K, $0.16/s at 4K. */
export const MINIMAX_H3: Record<string, number> = { "480P": 0.05, "768P": 0.06, "2K": 0.13, "4K": 0.16 };
/** MiniMax H3 reference-to-video: the first 5 reference images are free and each additional image costs $0.08. */
export const MINIMAX_H3_FREE_REFERENCES = 5;
export const MINIMAX_H3_EXTRA_REFERENCE = 0.08;
/** MiniMax H3-Max: $0.05/s at 480p, $0.08/s at 768p, $0.16/s at 1080p. */
export const MINIMAX_H3_MAX: Record<string, number> = { "480P": 0.05, "768P": 0.08, "1080P": 0.16 };
/** MiniMax H3-Max Turbo: $0.025/s at 480p, $0.04/s at 768p, $0.08/s at 1080p. */
export const MINIMAX_H3_MAX_TURBO: Record<string, number> = { "480P": 0.025, "768P": 0.04, "1080P": 0.08 };
/**
 * H3-Max bills "per second of generated video", and its schema says the
 * output "can run up to about 0.7 s longer than requested", so the extra
 * 0.7 s is charged up front.
 */
export const MINIMAX_H3_MAX_OVERRUN_SECONDS = 0.7;
export const minimaxResolutionLabel = (v: string): string => v.replace("P", "p");

/**
 * Seedance 2.5 is token-billed; fal states the per-second result: roughly
 * $0.2205/s at 480p, $0.4730/s at 720p, $1.164/s at 1080p. Reference images
 * add no tokens (only reference video duration does, and none is sent).
 * 16:9, 9:16 and 1:1 have the same pixel count at each resolution.
 */
export const SEEDANCE: Record<string, number> = { "480p": 0.2205, "720p": 0.473, "1080p": 1.164 };
/** Seedance 2.5 Flash: roughly $0.1345/s at 480p, $0.3024/s at 720p (token formula on a 16:9 frame). */
export const SEEDANCE_FLASH: Record<string, number> = { "480p": 0.1345, "720p": 0.3024 };
export const SEEDANCE_DURATIONS = ["5", "8", "10", "15"] as const;

/** Wan 3.0: $0.05/s at 480p, $0.10/s at 720p, $0.20/s at 1080p. */
export const WAN3: Record<string, number> = { "480p": 0.05, "720p": 0.1, "1080p": 0.2 };
/**
 * Happy Wan: $0.05/s at 480p, $0.10/s at 720p, $0.20/s at 1080p (list price;
 * the 50% offer until 2027-01-14 is not passed through). Audio, input frames
 * and reference images add no charge; reference videos would, and none are sent.
 */
export const HAPPY_WAN: Record<string, number> = { "480p": 0.05, "720p": 0.1, "1080p": 0.2 };

/** PixVerse V7: $0.03552/s at 480p, $0.07104/s at 720p, $0.14208/s at 1080p, $0.26640/s at 2K; audio and image references are free. */
export const PIXVERSE7: Record<string, number> = { "480p": 0.03552, "720p": 0.07104, "1080p": 0.14208, "2k": 0.2664 };

/** LTX-2.5 Pro: $0.12/s at 720p, $0.17/s at 1080p. */
export const LTX_PRO: Record<string, number> = { "720p": 0.12, "1080p": 0.17 };
/** LTX-2.5 Fast: $0.09/s at 720p, $0.13/s at 1080p, $0.19/s at 1440p, $0.30/s at 4K; native audio included. */
export const LTX_FAST: Record<string, number> = { "720p": 0.09, "1080p": 0.13, "1440p": 0.19, "2160p": 0.3 };
/** LTX-2.5 Fast runs up to 20 s at 720p and 1080p (25 fps), and up to 10 s at 1440p and 4K. */
export const LTX_FAST_HIGH_RES_MAX_SECONDS = 10;
export const ltxResolutionLabel = (v: string): string => (v === "2160p" ? "4K" : v);

/** Grok Imagine Video 1.5: $0.08/s at 480p, $0.14/s at 720p, $0.25/s at 1080p; each input or reference image adds $0.01. */
export const GROK: Record<string, number> = { "480p": 0.08, "720p": 0.14, "1080p": 0.25 };
/** Grok Imagine Video 1.5 Lite: $0.02/s at 480p, $0.03/s at 720p, $0.14/s at 1080p; each input image costs $0.01. */
export const GROK_LITE: Record<string, number> = { "480p": 0.02, "720p": 0.03, "1080p": 0.14 };
export const GROK_IMAGE_FEE = 0.01;
export const GROK_DURATIONS = ["6", "10", "15"] as const;

/**
 * Gemini Omni Flash 1.2: $0.0273/s at 360p, $0.0819/s at 720p, $0.1229/s at
 * 1080p, $0.2457/s at 4K, audio included, plus input tokens (text and
 * images) at $1.50 per million. The token count is not known before the run,
 * so it is bounded from above: one token per UTF-8 byte of the prompt (no
 * tokenizer emits more), a fixed allowance for fal's own instructions, and per
 * image the larger of 2,240 tokens and 258 tokens per 768 px tile.
 */
export const GEMINI_OMNI: Record<string, number> = { "360p": 0.0273, "720p": 0.0819, "1080p": 0.1229, "4k": 0.2457 };
const GEMINI_USD_PER_TOKEN = 1.5 / 1_000_000;
const GEMINI_FIXED_TOKENS = 1_000;
const GEMINI_IMAGE_TOKEN_FLOOR = 2_240;
const GEMINI_TILE_PX = 768;
const GEMINI_TOKENS_PER_TILE = 258;

export function geminiImageTokens(frame: MediaFrame | undefined): number {
  const tiles = frame ? Math.ceil(frame.width / GEMINI_TILE_PX) * Math.ceil(frame.height / GEMINI_TILE_PX) : 1;
  return Math.max(GEMINI_IMAGE_TOKEN_FLOOR, tiles * GEMINI_TOKENS_PER_TILE);
}

/** Upper bound, in USD, on Gemini's input-token charge for this prompt and these images. */
export function geminiTokenUsd(promptText: string, frames: (MediaFrame | undefined)[]): number {
  const promptTokens = new TextEncoder().encode(promptText).length;
  const imageTokens = frames.reduce((sum, f) => sum + geminiImageTokens(f), 0);
  return (GEMINI_FIXED_TOKENS + promptTokens + imageTokens) * GEMINI_USD_PER_TOKEN;
}

/** Vidu Q4: $0.045/s at 540p, $0.095/s at 720p, $0.12/s at 1080p, $0.19/s at 2K, $0.39/s at 4K; audio does not change it. */
export const VIDU_Q4: Record<string, number> = { "540p": 0.045, "720p": 0.095, "1080p": 0.12, "2K": 0.19, "4K": 0.39 };

/** Luma Ray 3.2 text to video, per clip: 5 s costs $0.50 at 540p, $1.00 at 720p, $2.00 at 1080p; 10 s costs twice that. */
export const LUMA_T2V_5S: Record<string, number> = { "540p": 0.5, "720p": 1, "1080p": 2 };
/** Luma Ray 3.2 image to video, per 5 s clip (the only length with a start frame): $0.15 at 540p, $0.30 at 720p, $1.20 at 1080p (SDR). */
export const LUMA_I2V_5S: Record<string, number> = { "540p": 0.15, "720p": 0.3, "1080p": 1.2 };

/** Hailuo 2.3 Pro (1080p): $0.49 per video. */
export const HAILUO_PRO_VIDEO = 0.49;

/** FLUX 3.1 Video (text and image to video): $0.12/s at 720p, $0.22/s at 1080p, $0.28/s at 1440p, $0.41/s at 4K (list price). */
export const FLUX_VIDEO: Record<string, number> = { "720p": 0.12, "1080p": 0.22, "1440p": 0.28, "2160p": 0.41 };
/** FLUX 3.1 Video reference-to-video: $0.13/s at 720p, $0.23/s at 1080p, $0.30/s at 1440p, $0.44/s at 4K (list price); references are not billed. */
export const FLUX_VIDEO_REFERENCE: Record<string, number> = { "720p": 0.13, "1080p": 0.23, "1440p": 0.3, "2160p": 0.44 };
export const fluxResolutionLabel = (v: string): string => (v === "2160p" ? "4K" : v);

/** Price of `seconds` of video at `res` from a per-second table. */
export const perSecond = (table: Record<string, number>, res: string, seconds: number): number => seconds * rate(table, res);
