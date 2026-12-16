/**
 * Current video models on fal (checked 2026-12-16). Prices are fal's
 * documented per-second rates by resolution, copied from each model page
 * (https://fal.ai/models/<slug>/llms.txt, "## Pricing"); the DB row for each
 * slug is per_usd at 1.0, so the estimate below is the whole price.
 */
import type { ToolField, ToolModel, Values } from "../fal-tools";
import { b, media, prompt, rate, s, select } from "../field-helpers";

const secondsOf = (v: Values, d: string) => Number(s(v.duration, d));
const sec = (x: string) => `${x} s`;
const soundToggle: ToolField = { kind: "toggle", name: "audio", label: "Generate sound", default: true, hint: "Adds matching ambient sound and dialogue." };

/* Kling 4.0: $0.157/s at 720p, $0.235/s at 1080p, $0.549/s at 4K (SDR). */
const KLING4: Record<string, number> = { "720p": 0.157, "1080p": 0.235, "4k": 0.549 };
const klingResolution = select("resolution", "Quality", ["720p", "1080p", "4k"], "1080p", (v) => (v === "4k" ? "4K" : v));
const klingDuration = select("duration", "Length", ["3", "5", "8", "10", "15"], "5", sec);

/* Seedance 2.5 Flash text to video: $0.1345/s at 480p, $0.3024/s at 720p
 * (token formula on a 16:9 frame; 9:16 and 1:1 have the same pixel count). */
const SEEDANCE_FLASH: Record<string, number> = { "480p": 0.1345, "720p": 0.3024 };
/* Seedance 2.5 image to video: $0.2205/s at 480p, $0.4730/s at 720p, $1.164/s at 1080p. */
const SEEDANCE_I2V: Record<string, number> = { "480p": 0.2205, "720p": 0.473, "1080p": 1.164 };
const seedanceDuration = select("duration", "Length", ["5", "8", "10", "15"], "5", sec);

/* MiniMax H3: $0.06/s at 768p, $0.13/s at 2K, $0.16/s at 4K. */
const MINIMAX_H3: Record<string, number> = { "768P": 0.06, "2K": 0.13, "4K": 0.16 };
const minimaxResolution = select("resolution", "Quality", ["768P", "2K", "4K"], "2K", (v) => (v === "768P" ? "768p" : v));
const minimaxDuration = select("duration", "Length", ["5", "10", "15"], "5", sec);

/* Grok Imagine Video 1.5: $0.08/s at 480p, $0.14/s at 720p, $0.25/s at 1080p;
 * image to video adds $0.01 per reference image. */
const GROK: Record<string, number> = { "480p": 0.08, "720p": 0.14, "1080p": 0.25 };
const GROK_REFERENCE_IMAGE = 0.01;
const grokResolution = select("resolution", "Quality", ["480p", "720p", "1080p"], "720p");
const grokDuration = select("duration", "Length", ["6", "10", "15"], "6", sec);

/* FLUX 3.1 Video: $0.12/s at 720p, $0.22/s at 1080p, $0.28/s at 1440p, $0.41/s at 4K
 * (list price; fal's temporary discount is not passed through). */
const FLUX_VIDEO: Record<string, number> = { "720p": 0.12, "1080p": 0.22, "1440p": 0.28, "2160p": 0.41 };

const wideShapes = (def = "16:9") => select("aspect", "Shape", ["16:9", "9:16", "1:1"], def);

export const TEXT_TO_VIDEO_MODELS: ToolModel[] = [
  {
    slug: "kling/v4/text-to-video",
    label: "Kling 4.0",
    note: "Kuaishou's Kling 4.0. 720p to 4K, 3 to 15 seconds.",
    fields: [prompt({ placeholder: "A slow dolly shot through a rain-soaked neon street at night, reflections on the asphalt" }), klingDuration, wideShapes(), klingResolution],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: s(v.resolution, "1080p") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(KLING4, s(v.resolution, "1080p")) }),
  },
  {
    slug: "bytedance/seedance-2.5/flash/text-to-video",
    label: "Seedance 2.5 Flash",
    note: "ByteDance's fast Seedance model, with sound. Up to 15 seconds.",
    fields: [
      prompt({ placeholder: "A chef flips a pancake in a sunlit kitchen, the camera circles around her" }),
      seedanceDuration,
      wideShapes(),
      select("resolution", "Quality", ["480p", "720p"], "720p"),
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
    slug: "minimax/h3/text-to-video",
    label: "MiniMax H3",
    note: "Sharp detail up to 4K at a low price. 5 to 15 seconds.",
    fields: [prompt({ placeholder: "Aerial shot over a misty pine forest at sunrise, slow forward motion" }), minimaxDuration, wideShapes(), minimaxResolution],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: s(v.resolution, "2K") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(MINIMAX_H3, s(v.resolution, "2K")) }),
  },
  {
    slug: "xai/grok-imagine-video/v1.5/text-to-video",
    label: "Grok Imagine 1.5",
    note: "xAI's video model, with sound. Up to 15 seconds.",
    fields: [prompt({ maxLength: 4096, placeholder: "A golden retriever surfing a small wave, slow motion, spray in the sunlight" }), grokDuration, wideShapes(), grokResolution, soundToggle],
    build: (v) => ({
      prompt: s(v.prompt),
      duration: secondsOf(v, "6"),
      aspect_ratio: s(v.aspect, "16:9"),
      resolution: s(v.resolution, "720p"),
      generate_audio: b(v.audio, true),
    }),
    estimate: (v) => ({ usd: secondsOf(v, "6") * rate(GROK, s(v.resolution, "720p")) }),
  },
  {
    slug: "blackforestlabs/flux-3.1/text-to-video",
    label: "FLUX 3.1 Video",
    note: "Black Forest Labs. Cinematic looks, 720p to 4K.",
    fields: [
      prompt({ placeholder: "Macro shot of ink drops blooming in water, deep blue and gold, studio lighting" }),
      select("duration", "Length", ["5", "10"], "5", sec),
      wideShapes(),
      select("resolution", "Quality", ["720p", "1080p", "1440p", "2160p"], "720p", (v) => (v === "2160p" ? "4K" : v)),
    ],
    build: (v) => ({ prompt: s(v.prompt), duration: secondsOf(v, "5"), aspect_ratio: s(v.aspect, "16:9"), resolution: s(v.resolution, "720p") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(FLUX_VIDEO, s(v.resolution, "720p")) }),
  },
];

export const IMAGE_TO_VIDEO_MODELS: ToolModel[] = [
  {
    slug: "kling/v4/image-to-video",
    label: "Kling 4.0",
    note: "Your image becomes the first frame. 720p to 4K, 3 to 15 seconds.",
    fields: [media("image", "Start image", ["image"]), prompt({ required: false, label: "Motion (optional)", rows: 3, placeholder: "She turns toward the camera and smiles" }), klingDuration, klingResolution],
    build: (v) => ({
      start_image_url: s(v.image),
      ...(s(v.prompt) ? { prompt: s(v.prompt) } : {}),
      duration: secondsOf(v, "5"),
      resolution: s(v.resolution, "1080p"),
    }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(KLING4, s(v.resolution, "1080p")) }),
  },
  {
    slug: "bytedance/seedance-2.5/image-to-video",
    label: "Seedance 2.5",
    note: "ByteDance, with sound. Natural motion from one image.",
    fields: [
      media("image", "Start image", ["image"]),
      prompt({ required: false, label: "Motion (optional)", rows: 3, placeholder: "The waves roll in and the camera slowly pulls back" }),
      seedanceDuration,
      select("resolution", "Quality", ["480p", "720p", "1080p"], "720p"),
      soundToggle,
    ],
    build: (v) => ({
      image_url: s(v.image),
      ...(s(v.prompt) ? { prompt: s(v.prompt) } : {}),
      duration: s(v.duration, "5"),
      resolution: s(v.resolution, "720p"),
      generate_audio: b(v.audio, true),
      codec: "H264",
    }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(SEEDANCE_I2V, s(v.resolution, "720p")) }),
  },
  {
    slug: "minimax/h3/image-to-video",
    label: "MiniMax H3",
    note: "Up to 4K at a low price. Needs a motion prompt.",
    fields: [media("image", "Start image", ["image"]), prompt({ label: "Motion", rows: 3, placeholder: "Leaves drift past as the camera pushes in" }), minimaxDuration, minimaxResolution],
    build: (v) => ({ image_url: s(v.image), prompt: s(v.prompt), duration: secondsOf(v, "5"), resolution: s(v.resolution, "2K") }),
    estimate: (v) => ({ usd: secondsOf(v, "5") * rate(MINIMAX_H3, s(v.resolution, "2K")) }),
  },
  {
    slug: "xai/grok-imagine-video/v1.5/image-to-video",
    label: "Grok Imagine 1.5",
    note: "xAI, with sound. Needs a motion prompt.",
    fields: [media("image", "Start image", ["image"]), prompt({ label: "Motion", maxLength: 4096, rows: 3, placeholder: "The city lights flicker on as night falls" }), grokDuration, grokResolution, soundToggle],
    build: (v) => ({
      image_url: s(v.image),
      prompt: s(v.prompt),
      duration: secondsOf(v, "6"),
      resolution: s(v.resolution, "720p"),
      generate_audio: b(v.audio, true),
    }),
    estimate: (v) => ({ usd: secondsOf(v, "6") * rate(GROK, s(v.resolution, "720p")) + GROK_REFERENCE_IMAGE }),
  },
];
