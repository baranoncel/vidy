/**
 * Text-to-video models, best first. Price tables and their sources are in
 * ./video-shared.ts; each estimate returns fal's whole price in USD.
 */
import type { ToolModel } from "../fal-tools";
import { b, opts, rate, s } from "../field-helpers";
import {
  FLUX_VIDEO,
  GEMINI_OMNI,
  GROK,
  GROK_DURATIONS,
  GROK_LITE,
  HAILUO_PRO_VIDEO,
  HAPPY_WAN,
  KLING4,
  KLING45,
  KLING_FLASH,
  LTX_FAST,
  LTX_FAST_HIGH_RES_MAX_SECONDS,
  LTX_PRO,
  LUMA_T2V_5S,
  MINIMAX_H3,
  MINIMAX_H3_MAX,
  MINIMAX_H3_MAX_OVERRUN_SECONDS,
  MINIMAX_H3_MAX_TURBO,
  PIXVERSE7,
  SEEDANCE,
  SEEDANCE_DURATIONS,
  SEEDANCE_FLASH,
  VEO,
  VEO_LEGACY_ROW_USD_PER_SECOND,
  VEO_LITE,
  WAN3,
  audioRate,
  durations,
  fluxResolutionLabel,
  geminiTokenUsd,
  ltxResolutionLabel,
  minimaxResolutionLabel,
  perSecond,
  resOf,
  resolutions,
  scenePrompt,
  secondsOf,
  shapes,
  soundOn,
  soundToggle,
} from "./video-shared";

const VEO_DURATIONS = ["4s", "6s", "8s"] as const;
const veoSeconds = (v: Parameters<ToolModel["build"]>[0]) => Number(s(v.duration, "8s").replace("s", ""));
const KLING4_DURATIONS = ["3", "5", "8", "10", "15"] as const;
const H3_MAX_DURATIONS = ["3", "5", "10", "15"] as const;

/* Veo 3.1 Fast (720p) predates the per_usd rows: its DB row is per_second at $0.10 and sound costs 1.5x ($0.15/s). */
const VEO_FAST_AUDIO_RATE = 1.5;

/** fal-ai/veo3.1, /fast and /lite text to video: the same contract, different price tables and resolutions. */
function veoTextToVideo(o: { slug: string; label: string; note: string; table: Record<string, readonly [number, number]>; perSecondRow?: number }): ToolModel {
  const res = Object.keys(o.table);
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [
      scenePrompt({ maxLength: 20000, placeholder: "A barista pours latte art in slow motion, warm morning light, shallow depth of field" }),
      durations(VEO_DURATIONS, "8s"),
      shapes(["16:9", "9:16"]),
      resolutions(res, "720p", (v) => (v === "4k" ? "4K" : v)),
      soundToggle,
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: s(v.duration, "8s"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p"), generate_audio: soundOn(v) }),
    estimate: (v) => {
      const usd = veoSeconds(v) * audioRate(o.table, resOf(v, "720p"), soundOn(v));
      return o.perSecondRow ? { durationSeconds: usd / o.perSecondRow } : { usd };
    },
  };
}

function h3MaxTextToVideo(o: { slug: string; label: string; note: string; table: Record<string, number> }): ToolModel {
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [
      scenePrompt({ maxLength: 50000, placeholder: "A paper boat drifts down a rain-filled gutter, the camera following at street level" }),
      durations(H3_MAX_DURATIONS, "5"),
      shapes(),
      resolutions(["480P", "768P", "1080P"], "768P", minimaxResolutionLabel),
    ],
    build: (v) => ({ prompt: s(v.prompt), prompt_expansion_mode: "balanced", duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "768P") }),
    estimate: (v) => ({ usd: perSecond(o.table, resOf(v, "768P"), secondsOf(v, "5") + MINIMAX_H3_MAX_OVERRUN_SECONDS) }),
  };
}

function ltxTextToVideo(o: { slug: string; label: string; note: string; table: Record<string, number>; durations: readonly string[] }): ToolModel {
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [
      scenePrompt({ maxLength: 5000, placeholder: "A hummingbird hovers at a red flower, wings a blur, soft morning backlight" }),
      durations(o.durations, "6"),
      shapes(["16:9", "9:16"]),
      resolutions(Object.keys(o.table), "1080p", ltxResolutionLabel),
      soundToggle,
    ],
    build: (v) => ({
      prompt: s(v.prompt),
      duration: secondsOf(v, "6"),
      aspect_ratio: s(v.aspect, "16:9"),
      resolution: resOf(v, "1080p"),
      fps: 25,
      generate_audio: soundOn(v),
    }),
    estimate: (v) => ({ usd: perSecond(o.table, resOf(v, "1080p"), secondsOf(v, "6")) }),
    check: (v) => ltxCheck(v),
  };
}

export function ltxCheck(v: Parameters<ToolModel["build"]>[0]): Record<string, string> {
  const high = ["1440p", "2160p"].includes(resOf(v, "1080p"));
  return high && secondsOf(v, "6") > LTX_FAST_HIGH_RES_MAX_SECONDS ? { duration: "At 1440p and 4K, videos can be up to 10 seconds." } : {};
}

export const TEXT_TO_VIDEO_MODELS: ToolModel[] = [
  {
    slug: "kling/v4.5-preview/text-to-video",
    label: "Kling 4.5",
    note: "Kuaishou's newest Kling, in preview, with sound. 480p draft or 1080p, 3 to 45 seconds.",
    fields: [
      scenePrompt({ maxLength: 52000, placeholder: "A slow dolly shot through a rain-soaked neon street at night, reflections on the asphalt" }),
      durations(["3", "5", "10", "15", "30", "45"], "5"),
      shapes(),
      resolutions(["480p", "1080p"], "1080p", (v) => (v === "480p" ? "480p draft" : v)),
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "1080p") }),
    estimate: (v) => ({ usd: perSecond(KLING45, resOf(v, "1080p"), secondsOf(v, "5")) }),
  },
  veoTextToVideo({
    slug: "fal-ai/veo3.1",
    label: "Veo 3.1",
    note: "Google's top Veo, with native sound. 720p to 4K, 4 to 8 seconds.",
    table: VEO,
    perSecondRow: VEO_LEGACY_ROW_USD_PER_SECOND,
  }),
  {
    slug: "kling/v4/text-to-video",
    label: "Kling 4.0",
    note: "Kuaishou's Kling 4.0. 720p to 4K, 3 to 15 seconds.",
    fields: [
      scenePrompt({ placeholder: "A slow dolly shot through a rain-soaked neon street at night, reflections on the asphalt" }),
      durations(KLING4_DURATIONS, "5"),
      shapes(),
      resolutions(["720p", "1080p", "4k"], "1080p", (v) => (v === "4k" ? "4K" : v)),
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: s(v.resolution, "1080p") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(KLING4, s(v.resolution, "1080p")) }),
  },
  {
    slug: "bytedance/seedance-2.5/us/text-to-video",
    label: "Seedance 2.5",
    note: "ByteDance's top Seedance, with sound. 480p to 1080p, 5 to 15 seconds.",
    fields: [
      scenePrompt({ placeholder: "A chef flips a pancake in a sunlit kitchen, the camera circles around her" }),
      durations(SEEDANCE_DURATIONS, "5"),
      shapes(),
      resolutions(["480p", "720p", "1080p"], "720p"),
      soundToggle,
    ],
    build: (v) => ({
      prompt: s(v.prompt),
      duration: s(v.duration, "5"),
      aspect_ratio: s(v.aspect, "16:9"),
      resolution: resOf(v, "720p"),
      generate_audio: soundOn(v),
      codec: "H264",
    }),
    estimate: (v) => ({ usd: perSecond(SEEDANCE, resOf(v, "720p"), secondsOf(v, "5")) }),
  },
  {
    slug: "blackforestlabs/flux-3.1/text-to-video",
    label: "FLUX 3.1 Video",
    note: "Black Forest Labs. Cinematic looks, 720p to 4K.",
    fields: [
      scenePrompt({ placeholder: "Macro shot of ink drops blooming in water, deep blue and gold, studio lighting" }),
      durations(["5", "10"], "5"),
      shapes(),
      resolutions(["720p", "1080p", "1440p", "2160p"], "720p", fluxResolutionLabel),
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: s(v.resolution, "720p") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(FLUX_VIDEO, s(v.resolution, "720p")) }),
  },
  {
    slug: "pixverse/v7/text-to-video",
    label: "PixVerse V7",
    note: "PixVerse's newest model, sound included. 480p to 2K, 3 to 60 seconds.",
    fields: [
      scenePrompt({ maxLength: 20000, placeholder: "A skateboarder kickflips down a sunlit stairway, slow motion, crowd cheering" }),
      durations(["3", "5", "8", "10", "15", "30", "60"], "5"),
      shapes(),
      resolutions(["480p", "720p", "1080p", "2k"], "720p", (v) => (v === "2k" ? "2K" : v)),
      soundToggle,
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p"), generate_audio_switch: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(PIXVERSE7, resOf(v, "720p"), secondsOf(v, "5")) }),
  },
  {
    slug: "alibaba/happy-wan/text-to-video",
    label: "Happy Wan",
    note: "Alibaba's newest Wan, with sound. 480p to 1080p, 2 to 45 seconds.",
    fields: [
      scenePrompt({ maxLength: 25000, placeholder: "Two kids race paper boats down a rain-filled street, laughing, handheld camera" }),
      durations(["2", "5", "10", "15", "30", "45"], "5"),
      shapes(),
      resolutions(["480p", "720p", "1080p"], "1080p"),
      soundToggle,
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "1080p"), audio: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(HAPPY_WAN, resOf(v, "1080p"), secondsOf(v, "5")) }),
  },
  {
    slug: "alibaba/wan-3.0/text-to-video",
    label: "Wan 3.0",
    note: "Alibaba Wan 3.0, with sound. 480p to 1080p, 2 to 30 seconds.",
    fields: [
      scenePrompt({ maxLength: 20000, placeholder: "A lighthouse keeper climbs the spiral stairs at dusk, lantern swinging, waves crashing outside" }),
      durations(["2", "5", "10", "15", "30"], "5"),
      shapes(),
      resolutions(["480p", "720p", "1080p"], "1080p"),
      soundToggle,
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "1080p"), audio: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(WAN3, resOf(v, "1080p"), secondsOf(v, "5")) }),
  },
  h3MaxTextToVideo({
    slug: "minimax/h3-max/text-to-video",
    label: "MiniMax H3-Max",
    note: "fal's tuned MiniMax H3, with sound. 480p to 1080p, up to 15 seconds.",
    table: MINIMAX_H3_MAX,
  }),
  {
    slug: "minimax/h3/text-to-video",
    label: "MiniMax H3",
    note: "Sharp detail up to 4K at a low price, with sound. 5 to 15 seconds.",
    fields: [
      scenePrompt({ placeholder: "Aerial shot over a misty pine forest at sunrise, slow forward motion" }),
      durations(["5", "10", "15"], "5"),
      shapes(),
      resolutions(["768P", "2K", "4K"], "2K", minimaxResolutionLabel),
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: s(v.resolution, "2K") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(MINIMAX_H3, s(v.resolution, "2K")) }),
  },
  {
    slug: "google/gemini-omni-flash/v1.2/text-to-video",
    label: "Gemini Omni Flash 1.2",
    note: "Google's multimodal video model, with sound. 360p to 4K, 3 to 15 seconds.",
    fields: [
      scenePrompt({ maxLength: 20000, placeholder: "A street musician plays violin under a bridge as snow begins to fall" }),
      durations(["3", "5", "8", "10", "15"], "8"),
      shapes(["16:9", "9:16"]),
      resolutions(["360p", "720p", "1080p", "4k"], "720p", (v) => (v === "4k" ? "4K" : v)),
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "8"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p") }),
    estimate: (v) => ({ usd: perSecond(GEMINI_OMNI, resOf(v, "720p"), secondsOf(v, "8")) + geminiTokenUsd(s(v.prompt), []) }),
  },
  {
    slug: "xai/grok-imagine-video/v1.5/text-to-video",
    label: "Grok Imagine 1.5",
    note: "xAI's video model, with sound. Up to 15 seconds.",
    fields: [scenePrompt({ maxLength: 4096, placeholder: "A golden retriever surfing a small wave, slow motion, spray in the sunlight" }), durations(GROK_DURATIONS, "6"), shapes(), resolutions(["480p", "720p", "1080p"], "720p"), soundToggle],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "6"), aspect_ratio: s(v.aspect, "16:9"), resolution: s(v.resolution, "720p"), generate_audio: b(v.audio, true) }),
    estimate: (v) => ({ usd: secondsOf(v, "6") * rate(GROK, s(v.resolution, "720p")) }),
  },
  ltxTextToVideo({
    slug: "lightricks/ltx-2.5/text-to-video/pro",
    label: "LTX-2.5 Pro",
    note: "Lightricks, video and sound in one pass. 720p or 1080p, 6 to 10 seconds.",
    table: LTX_PRO,
    durations: ["6", "8", "10"],
  }),
  {
    slug: "luma/agent/ray/v3.2/text-to-video",
    label: "Luma Ray 3.2",
    note: "Luma's cinematic model. 540p to 1080p, 5 or 10 seconds. No sound.",
    fields: [
      scenePrompt({ maxLength: 6000, placeholder: "A vintage car drives along a cliffside road at golden hour, drone shot" }),
      durations(["5s", "10s"], "5s"),
      shapes(),
      resolutions(["540p", "720p", "1080p"], "720p"),
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: s(v.duration, "5s"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p") }),
    estimate: (v) => ({ usd: rate(LUMA_T2V_5S, resOf(v, "720p")) * (s(v.duration, "5s") === "5s" ? 1 : 2) }),
  },
  {
    slug: "fal-ai/veo3.1/fast",
    label: "Veo 3.1 Fast",
    note: "Google Veo with native audio, 4 to 8 seconds.",
    fields: [
      scenePrompt({ placeholder: "A barista pours latte art in slow motion, warm morning light, shallow depth of field" }),
      { kind: "select", name: "duration", label: "Length", options: opts(VEO_DURATIONS, (v) => v.replace("s", " s")), default: "8s" },
      { kind: "select", name: "aspect", label: "Shape", options: opts(["16:9", "9:16"]), default: "16:9" },
      soundToggle,
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: s(v.duration, "8s"), aspect_ratio: s(v.aspect, "16:9"), resolution: "720p", generate_audio: b(v.audio, true) }),
    estimate: (v) => ({ durationSeconds: veoSeconds(v) * (soundOn(v) ? VEO_FAST_AUDIO_RATE : 1) }),
  },
  {
    slug: "bytedance/seedance-2.5/flash/text-to-video",
    label: "Seedance 2.5 Flash",
    note: "ByteDance's fast Seedance model, with sound. Up to 15 seconds.",
    fields: [
      scenePrompt({ placeholder: "A chef flips a pancake in a sunlit kitchen, the camera circles around her" }),
      durations(SEEDANCE_DURATIONS, "5"),
      shapes(),
      resolutions(["480p", "720p"], "720p"),
      soundToggle,
    ],
    build: (v) => ({
      prompt: s(v.prompt),
      duration: s(v.duration, "5"),
      aspect_ratio: s(v.aspect, "16:9"),
      resolution: s(v.resolution, "720p"),
      generate_audio: b(v.audio, true),
      codec: "H264",
    }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(SEEDANCE_FLASH, s(v.resolution, "720p")) }),
  },
  {
    slug: "kling/v4/flash/text-to-video",
    label: "Kling 4.0 Flash",
    note: "Fast, low-cost Kling at 720p, with sound. 3 to 20 seconds.",
    fields: [scenePrompt({ maxLength: 26000, placeholder: "A red kite climbs over a windy beach, kids running below" }), durations(["3", "5", "8", "10", "15", "20"], "5"), shapes()],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: "720p" }),
    estimate: (v) => ({ usd: perSecond(KLING_FLASH, "720p", secondsOf(v, "5")) }),
  },
  h3MaxTextToVideo({
    slug: "minimax/h3-max-turbo/text-to-video",
    label: "MiniMax H3-Max Turbo",
    note: "The fastest H3-Max at half the price, with sound. Up to 15 seconds.",
    table: MINIMAX_H3_MAX_TURBO,
  }),
  ltxTextToVideo({
    slug: "lightricks/ltx-2.5/text-to-video/fast",
    label: "LTX-2.5 Fast",
    note: "Lightricks, quick drafts with sound. 720p to 4K, 6 to 20 seconds.",
    table: LTX_FAST,
    durations: ["6", "8", "10", "12", "14", "16", "18", "20"],
  }),
  veoTextToVideo({ slug: "fal-ai/veo3.1/lite", label: "Veo 3.1 Lite", note: "Google's lowest-cost Veo, with sound. 720p or 1080p, 4 to 8 seconds.", table: VEO_LITE }),
  {
    slug: "xai/grok-imagine-video/v1.5/lite/text-to-video",
    label: "Grok Imagine 1.5 Lite",
    note: "xAI's low-cost video model, with sound. Up to 15 seconds.",
    fields: [scenePrompt({ maxLength: 4096, placeholder: "A cat chases a laser dot across a wooden floor, playful, warm light" }), durations(GROK_DURATIONS, "6"), shapes(), resolutions(["480p", "720p", "1080p"], "720p"), soundToggle],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "6"), aspect_ratio: s(v.aspect, "16:9"), resolution: resOf(v, "720p"), generate_audio: soundOn(v) }),
    estimate: (v) => ({ usd: perSecond(GROK_LITE, resOf(v, "720p"), secondsOf(v, "6")) }),
  },
  {
    slug: "fal-ai/minimax/hailuo-2.3/pro/text-to-video",
    label: "Hailuo 2.3",
    note: "MiniMax Hailuo 2.3 Pro: one 1080p clip per run, flat price.",
    fields: [scenePrompt({ maxLength: 2000, placeholder: "A ballerina spins on a rooftop at sunset, city skyline behind her" })],
    build: (v) => ({ prompt: s(v.prompt), prompt_optimizer: true }),
    estimate: () => ({ usd: HAILUO_PRO_VIDEO }),
  },
];
