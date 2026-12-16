/**
 * Image-to-video (a start frame) and frames-to-video (a start and an end
 * frame) models, best first. Most families serve both from one endpoint, so
 * each builder below makes either method. Price tables and their sources are
 * in ./video-shared.ts; each estimate returns fal's whole price in USD.
 */
import type { ToolField, ToolModel, Values } from "../fal-tools";
import { b, rate, s } from "../field-helpers";
import {
  FLUX_VIDEO,
  GEMINI_OMNI,
  GROK,
  GROK_DURATIONS,
  GROK_IMAGE_FEE,
  GROK_LITE,
  HAILUO_PRO_VIDEO,
  HAPPY_WAN,
  KLING4,
  KLING45,
  KLING_FLASH,
  LTX_FAST,
  LTX_PRO,
  LUMA_I2V_5S,
  MINIMAX_H3,
  MINIMAX_H3_MAX,
  MINIMAX_H3_MAX_OVERRUN_SECONDS,
  MINIMAX_H3_MAX_TURBO,
  PIXVERSE7,
  SEEDANCE,
  SEEDANCE_DURATIONS,
  SEEDANCE_FLASH,
  VEO,
  VEO_FAST,
  VEO_LEGACY_ROW_USD_PER_SECOND,
  VEO_LITE,
  VIDU_Q4,
  WAN3,
  audioRate,
  durations,
  firstFrame,
  fluxResolutionLabel,
  geminiTokenUsd,
  lastFrame,
  ltxResolutionLabel,
  minimaxResolutionLabel,
  motionPrompt,
  optionalPrompt,
  perSecond,
  resOf,
  resolutions,
  secondsOf,
  shapes,
  soundOn,
  soundToggle,
  startImage,
  transitionPrompt,
} from "./video-shared";
import { ltxCheck } from "./text-to-video";

type Mode = "start" | "frames";

interface PromptRule {
  required: boolean;
  maxLength?: number;
}

/** The image and prompt fields: a start image, or a first and last frame. */
const imageFields = (mode: Mode, p: PromptRule): ToolField[] =>
  mode === "frames" ? [firstFrame, lastFrame, transitionPrompt(p)] : [startImage, motionPrompt(p)];

/** The end frame under the endpoint's own name, only for frames-to-video. */
const endOf = (mode: Mode, v: Values, key = "end_image_url"): Record<string, string> => (mode === "frames" ? { [key]: s(v.end) } : {});
const imageCount = (mode: Mode): number => (mode === "frames" ? 2 : 1);
const promptOf = (p: PromptRule, v: Values): { prompt?: string } => (p.required ? { prompt: s(v.prompt) } : optionalPrompt(v));

const VEO_DURATIONS = ["4s", "6s", "8s"] as const;
const veoSeconds = (v: Values): number => Number(s(v.duration, "8s").replace("s", ""));
/* Veo 3.1 Fast image to video (720p) predates the per_usd rows: per_second at $0.10, sound costs 1.5x. */
const VEO_FAST_AUDIO_RATE = 1.5;
const KLING4_DURATIONS = ["3", "5", "8", "10", "15"] as const;
const H3_MAX_DURATIONS = ["3", "5", "10", "15"] as const;
const LTX_FAST_DURATIONS = ["6", "8", "10", "12", "14", "16", "18", "20"] as const;

function kling45(mode: Mode): ToolModel {
  const p = { required: false, maxLength: 52000 };
  return {
    slug: "kling/v4.5-preview/image-to-video",
    label: "Kling 4.5",
    note: mode === "frames" ? "Kuaishou's newest Kling, in preview, with sound. 480p draft or 1080p, 3 to 45 seconds." : "Your image becomes the first frame, with sound. 480p draft or 1080p, 3 to 45 seconds.",
    fields: [...imageFields(mode, p), durations(["3", "5", "10", "15", "30", "45"], "5"), resolutions(["480p", "1080p"], "1080p", (v) => (v === "480p" ? "480p draft" : v))],
    build: (v) => ({ start_image_url: s(v.image), ...endOf(mode, v), ...promptOf(p, v), duration: secondsOf(v, "5"), resolution: resOf(v, "1080p") }),
    estimate: (v) => ({ usd: perSecond(KLING45, resOf(v, "1080p"), secondsOf(v, "5")) }),
  };
}

function kling4(mode: Mode): ToolModel {
  const p = { required: false };
  return {
    slug: "kling/v4/image-to-video",
    label: "Kling 4.0",
    note: mode === "frames" ? "Kuaishou's Kling 4.0. 720p to 4K, 3 to 15 seconds." : "Your image becomes the first frame. 720p to 4K, 3 to 15 seconds.",
    fields: [...imageFields(mode, p), durations(KLING4_DURATIONS, "5"), resolutions(["720p", "1080p", "4k"], "1080p", (v) => (v === "4k" ? "4K" : v))],
    build: (v) => ({ start_image_url: s(v.image), ...endOf(mode, v), ...promptOf(p, v), duration: secondsOf(v, "5"), resolution: s(v.resolution, "1080p") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(KLING4, s(v.resolution, "1080p")) }),
  };
}

/** fal-ai/veo3.1 (and /fast, /lite): image-to-video takes image_url, first-last-frame takes first_frame_url and last_frame_url. */
interface VeoTier {
  base: string;
  label: string;
  note: string;
  table: Record<string, readonly [number, number]>;
  /** Set for slugs whose DB row is per_second at this rate rather than per_usd. */
  perSecondRow?: (mode: Mode) => number | undefined;
}

function veo(mode: Mode, tier: VeoTier): ToolModel {
  const p = { required: true, maxLength: 20000 };
  return {
    slug: `${tier.base}/${mode === "frames" ? "first-last-frame-to-video" : "image-to-video"}`,
    label: tier.label,
    note: tier.note,
    fields: [...imageFields(mode, p), durations(VEO_DURATIONS, "8s"), resolutions(Object.keys(tier.table), "720p", (v) => (v === "4k" ? "4K" : v)), soundToggle],
    build: (v) => ({
      ...(mode === "frames" ? { first_frame_url: s(v.image), last_frame_url: s(v.end) } : { image_url: s(v.image) }),
      prompt: s(v.prompt),
      duration: s(v.duration, "8s"),
      resolution: resOf(v, "720p"),
      generate_audio: soundOn(v),
    }),
    estimate: (v) => {
      const usd = veoSeconds(v) * audioRate(tier.table, resOf(v, "720p"), soundOn(v));
      const row = tier.perSecondRow?.(mode);
      return row ? { durationSeconds: usd / row } : { usd };
    },
  };
}

const VEO_TIER: VeoTier = {
  base: "fal-ai/veo3.1",
  label: "Veo 3.1",
  note: "Google's top Veo, with native sound. 720p to 4K, 4 to 8 seconds.",
  table: VEO,
  // fal-ai/veo3.1/image-to-video has the legacy per_second row; first-last-frame is per_usd.
  perSecondRow: (mode) => (mode === "start" ? VEO_LEGACY_ROW_USD_PER_SECOND : undefined),
};
const VEO_FAST_TIER: VeoTier = { base: "fal-ai/veo3.1/fast", label: "Veo 3.1 Fast", note: "Google Veo with native sound, faster and cheaper. 720p to 4K.", table: VEO_FAST };
const VEO_LITE_TIER: VeoTier = { base: "fal-ai/veo3.1/lite", label: "Veo 3.1 Lite", note: "Google's lowest-cost Veo, with sound. 720p or 1080p, 4 to 8 seconds.", table: VEO_LITE };

function seedance(mode: Mode, tier: "pro" | "flash"): ToolModel {
  const p = { required: false };
  const pro = tier === "pro";
  const table = pro ? SEEDANCE : SEEDANCE_FLASH;
  return {
    slug: pro ? "bytedance/seedance-2.5/image-to-video" : "bytedance/seedance-2.5/flash/image-to-video",
    label: pro ? "Seedance 2.5" : "Seedance 2.5 Flash",
    note: pro ? "ByteDance, with sound. Natural motion from one image." : "ByteDance's fast Seedance, with sound. 480p or 720p.",
    fields: [...imageFields(mode, p), durations(SEEDANCE_DURATIONS, "5"), resolutions(Object.keys(table), "720p"), soundToggle],
    build: (v) => ({
      image_url: s(v.image),
      ...endOf(mode, v),
      ...promptOf(p, v),
      duration: s(v.duration, "5"),
      resolution: resOf(v, "720p"),
      generate_audio: b(v.audio, true),
      codec: "H264",
    }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(table, resOf(v, "720p")) }),
  };
}

function wan(mode: Mode, family: "wan3" | "happy"): ToolModel {
  const happy = family === "happy";
  const p = happy ? { required: true, maxLength: 25000 } : { required: false, maxLength: 20000 };
  const table = happy ? HAPPY_WAN : WAN3;
  return {
    slug: happy ? "alibaba/happy-wan/image-to-video" : "alibaba/wan-3.0/image-to-video",
    label: happy ? "Happy Wan" : "Wan 3.0",
    note: happy ? "Alibaba's newest Wan, with sound. 480p to 1080p, 2 to 45 seconds." : "Alibaba Wan 3.0, with sound. 480p to 1080p, 2 to 30 seconds.",
    fields: [...imageFields(mode, p), durations(happy ? ["2", "5", "10", "15", "30", "45"] : ["2", "5", "10", "15", "30"], "5"), resolutions(["480p", "720p", "1080p"], "1080p"), soundToggle],
    build: (v) => ({ start_image_url: s(v.image), ...endOf(mode, v), ...promptOf(p, v), duration: secondsOf(v, "5"), resolution: resOf(v, "1080p"), audio: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(table, resOf(v, "1080p"), secondsOf(v, "5")) }),
  };
}

function h3Max(mode: Mode, tier: "max" | "turbo"): ToolModel {
  const p = { required: true, maxLength: 50000 };
  const turbo = tier === "turbo";
  const table = turbo ? MINIMAX_H3_MAX_TURBO : MINIMAX_H3_MAX;
  return {
    slug: turbo ? "minimax/h3-max-turbo/image-to-video" : "minimax/h3-max/image-to-video",
    label: turbo ? "MiniMax H3-Max Turbo" : "MiniMax H3-Max",
    note: turbo ? "The fastest H3-Max at half the price, with sound. Up to 15 seconds." : "fal's tuned MiniMax H3, with sound. 480p to 1080p, up to 15 seconds.",
    fields: [...imageFields(mode, p), durations(H3_MAX_DURATIONS, "5"), resolutions(["480P", "768P", "1080P"], "768P", minimaxResolutionLabel)],
    build: (v) => ({ image_url: s(v.image), ...endOf(mode, v), prompt: s(v.prompt), prompt_expansion_mode: "balanced", duration: secondsOf(v, "5"), resolution: resOf(v, "768P") }),
    estimate: (v) => ({ usd: perSecond(table, resOf(v, "768P"), secondsOf(v, "5") + MINIMAX_H3_MAX_OVERRUN_SECONDS) }),
  };
}

function minimaxH3(mode: Mode): ToolModel {
  const p = { required: true };
  return {
    slug: "minimax/h3/image-to-video",
    label: "MiniMax H3",
    note: "Up to 4K at a low price, with sound. Needs a motion prompt.",
    fields: [...imageFields(mode, p), durations(["5", "10", "15"], "5"), resolutions(["768P", "2K", "4K"], "2K", minimaxResolutionLabel)],
    build: (v) => ({ image_url: s(v.image), ...endOf(mode, v), prompt: s(v.prompt), duration: secondsOf(v, "5"), resolution: s(v.resolution, "2K") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(MINIMAX_H3, s(v.resolution, "2K")) }),
  };
}

function gemini(mode: Mode): ToolModel {
  const p = { required: true, maxLength: 20000 };
  return {
    slug: "google/gemini-omni-flash/v1.2/image-to-video",
    label: "Gemini Omni Flash 1.2",
    note: "Google's multimodal video model, with sound. 360p to 4K, 3 to 15 seconds.",
    fields: [...imageFields(mode, p), durations(["3", "5", "8", "10", "15"], "8"), shapes(["16:9", "9:16"]), resolutions(["360p", "720p", "1080p", "4k"], "720p", (v) => (v === "4k" ? "4K" : v))],
    build: (v) => ({ image_url: s(v.image), ...endOf(mode, v), prompt: s(v.prompt), duration: secondsOf(v, "8"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p") }),
    estimate: (v, m) => {
      const frames = mode === "frames" ? [m.mediaFrames?.image, m.mediaFrames?.end] : [m.mediaFrames?.image];
      return { usd: perSecond(GEMINI_OMNI, resOf(v, "720p"), secondsOf(v, "8")) + geminiTokenUsd(s(v.prompt), frames) };
    },
  };
}

function grok(mode: Mode, tier: "full" | "lite"): ToolModel {
  const p = { required: true, maxLength: 4096 };
  const lite = tier === "lite";
  const table = lite ? GROK_LITE : GROK;
  return {
    slug: lite ? "xai/grok-imagine-video/v1.5/lite/image-to-video" : "xai/grok-imagine-video/v1.5/image-to-video",
    label: lite ? "Grok Imagine 1.5 Lite" : "Grok Imagine 1.5",
    note: lite ? "xAI's low-cost video model, with sound. Up to 15 seconds." : "xAI, with sound. Needs a motion prompt.",
    fields: [...imageFields(mode, p), durations(GROK_DURATIONS, "6"), resolutions(["480p", "720p", "1080p"], "720p"), soundToggle],
    build: (v) => ({ image_url: s(v.image), ...endOf(mode, v), prompt: s(v.prompt), duration: secondsOf(v, "6"), resolution: resOf(v, "720p"), generate_audio: b(v.audio, true) }),
    // Each input image is billed, so a first and last frame cost two image fees.
    estimate: (v) => ({ usd: perSecond(table, resOf(v, "720p"), secondsOf(v, "6")) + GROK_IMAGE_FEE * imageCount(mode) }),
  };
}

function ltx(mode: Mode, tier: "pro" | "fast"): ToolModel {
  const p = { required: true, maxLength: 5000 };
  const fast = tier === "fast";
  const table = fast ? LTX_FAST : LTX_PRO;
  return {
    slug: fast ? "lightricks/ltx-2.5/image-to-video/fast" : "lightricks/ltx-2.5/image-to-video/pro",
    label: fast ? "LTX-2.5 Fast" : "LTX-2.5 Pro",
    note: fast ? "Lightricks, quick drafts with sound. 720p to 4K, 6 to 20 seconds." : "Lightricks, video and sound in one pass. 720p or 1080p, 6 to 10 seconds.",
    fields: [...imageFields(mode, p), durations(fast ? LTX_FAST_DURATIONS : ["6", "8", "10"], "6"), resolutions(Object.keys(table), "1080p", ltxResolutionLabel), soundToggle],
    build: (v) => ({ image_url: s(v.image), ...endOf(mode, v), prompt: s(v.prompt), duration: secondsOf(v, "6"), resolution: resOf(v, "1080p"), fps: 25, generate_audio: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(table, resOf(v, "1080p"), secondsOf(v, "6")) }),
    ...(fast ? { check: ltxCheck } : {}),
  };
}

function luma(mode: Mode): ToolModel {
  const p = { required: true, maxLength: 6000 };
  return {
    slug: "luma/agent/ray/v3.2/image-to-video",
    label: "Luma Ray 3.2",
    note: "Luma's cinematic model. 540p to 1080p, 5-second clips. No sound.",
    fields: [...imageFields(mode, p), resolutions(["540p", "720p", "1080p"], "720p")],
    // 10 s needs keyframes, which we do not send, so every clip is 5 s.
    build: (v) => ({ image_url: s(v.image), ...endOf(mode, v), prompt: s(v.prompt), duration: "5s", resolution: resOf(v, "720p") }),
    estimate: (v) => ({ usd: rate(LUMA_I2V_5S, resOf(v, "720p")) }),
  };
}

function pixverse(): ToolModel {
  const p = { required: false, maxLength: 20000 };
  return {
    slug: "pixverse/v7/image-to-video",
    label: "PixVerse V7",
    note: "PixVerse's newest model, sound included. 480p to 2K, 3 to 60 seconds.",
    fields: [...imageFields("start", p), durations(["3", "5", "8", "10", "15", "30", "60"], "5"), resolutions(["480p", "720p", "1080p", "2k"], "720p", (v) => (v === "2k" ? "2K" : v)), soundToggle],
    build: (v) => ({ image_url: s(v.image), ...promptOf(p, v), duration: secondsOf(v, "5"), resolution: resOf(v, "720p"), generate_audio_switch: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(PIXVERSE7, resOf(v, "720p"), secondsOf(v, "5")) }),
  };
}

function vidu(): ToolModel {
  const p = { required: false, maxLength: 5000 };
  return {
    slug: "fal-ai/vidu/q4/image-to-video",
    label: "Vidu Q4",
    note: "Vidu's newest model, with native sound. 540p to 4K, 3 to 16 seconds.",
    fields: [...imageFields("start", p), durations(["3", "5", "8", "10", "16"], "5"), resolutions(["540p", "720p", "1080p", "2K", "4K"], "720p")],
    build: (v) => ({ image_url: s(v.image), ...promptOf(p, v), duration: secondsOf(v, "5"), resolution: resOf(v, "720p") }),
    estimate: (v) => ({ usd: perSecond(VIDU_Q4, resOf(v, "720p"), secondsOf(v, "5")) }),
  };
}

function flux(): ToolModel {
  const p = { required: true };
  return {
    slug: "blackforestlabs/flux-3.1/image-to-video",
    label: "FLUX 3.1 Video",
    note: "Black Forest Labs, with sound. 720p to 4K, 5 or 10 seconds.",
    fields: [...imageFields("start", p), durations(["5", "10"], "5"), resolutions(["720p", "1080p", "1440p", "2160p"], "720p", fluxResolutionLabel)],
    build: (v) => ({ image_url: s(v.image), prompt: s(v.prompt), duration: secondsOf(v, "5"), resolution: resOf(v, "720p") }),
    estimate: (v) => ({ usd: perSecond(FLUX_VIDEO, resOf(v, "720p"), secondsOf(v, "5")) }),
  };
}

function klingFlash(): ToolModel {
  const p = { required: false, maxLength: 26000 };
  return {
    slug: "kling/v4/flash/image-to-video",
    label: "Kling 4.0 Flash",
    note: "Fast, low-cost Kling at 720p, with sound. 3 to 20 seconds.",
    fields: [...imageFields("start", p), durations(["3", "5", "8", "10", "15", "20"], "5")],
    build: (v) => ({ start_image_url: s(v.image), ...promptOf(p, v), duration: secondsOf(v, "5"), resolution: "720p" }),
    estimate: (v) => ({ usd: perSecond(KLING_FLASH, "720p", secondsOf(v, "5")) }),
  };
}

const veoFastLegacy: ToolModel = {
  slug: "fal-ai/veo3.1/fast/image-to-video",
  label: "Veo 3.1 Fast",
  note: "Native audio. Needs a motion prompt.",
  fields: [
    startImage,
    motionPrompt({ placeholder: "He turns to the camera and smiles while the city lights flicker behind him" }),
    durations(VEO_DURATIONS, "8s"),
    soundToggle,
  ],
  build: (v) => ({ image_url: s(v.image), prompt: s(v.prompt), duration: s(v.duration, "8s"), resolution: "720p", generate_audio: b(v.audio, true) }),
  estimate: (v) => ({ durationSeconds: veoSeconds(v) * (soundOn(v) ? VEO_FAST_AUDIO_RATE : 1) }),
};

const hailuo: ToolModel = {
  slug: "fal-ai/minimax/hailuo-2.3/pro/image-to-video",
  label: "Hailuo 2.3",
  note: "MiniMax Hailuo 2.3 Pro: one 1080p clip per run, flat price.",
  fields: [startImage, motionPrompt({ maxLength: 2000 })],
  build: (v) => ({ image_url: s(v.image), prompt: s(v.prompt), prompt_optimizer: true }),
  estimate: () => ({ usd: HAILUO_PRO_VIDEO }),
};

export const IMAGE_TO_VIDEO_MODELS: ToolModel[] = [
  kling45("start"),
  veo("start", VEO_TIER),
  kling4("start"),
  seedance("start", "pro"),
  flux(),
  pixverse(),
  wan("start", "happy"),
  wan("start", "wan3"),
  vidu(),
  h3Max("start", "max"),
  minimaxH3("start"),
  gemini("start"),
  grok("start", "full"),
  ltx("start", "pro"),
  luma("start"),
  veoFastLegacy,
  seedance("start", "flash"),
  klingFlash(),
  h3Max("start", "turbo"),
  ltx("start", "fast"),
  veo("start", VEO_LITE_TIER),
  grok("start", "lite"),
  hailuo,
];

export const FRAMES_TO_VIDEO_MODELS: ToolModel[] = [
  kling45("frames"),
  veo("frames", VEO_TIER),
  kling4("frames"),
  seedance("frames", "pro"),
  wan("frames", "happy"),
  wan("frames", "wan3"),
  h3Max("frames", "max"),
  minimaxH3("frames"),
  gemini("frames"),
  grok("frames", "full"),
  ltx("frames", "pro"),
  luma("frames"),
  veo("frames", VEO_FAST_TIER),
  seedance("frames", "flash"),
  h3Max("frames", "turbo"),
  ltx("frames", "fast"),
  veo("frames", VEO_LITE_TIER),
  // Grok Imagine 1.5 Lite is left out: fal answers 422 "`end_image_url` is only supported by
  // Grok Imagine Video 1.5." although the lite schema lists the field (real run, 2026-12-16).
];
