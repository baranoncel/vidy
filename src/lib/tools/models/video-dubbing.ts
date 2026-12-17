/**
 * Translate the speech in a video into another language, best first. Prices
 * are fal's list prices from each model page
 * (https://fal.ai/models/<slug>/llms.txt, "## Pricing", checked 2026-12-17);
 * the DB row for each slug is per_usd at 1.0.
 */
import type { ToolField, ToolModel } from "../fal-tools";
import { n, s } from "../field-helpers";
import { MP4_MOV, sourceVideo, startedMinutes, videoCheck, videoSeconds } from "./video-input";

/** VEED Dubbing Pro: "$0.18 per second of input video ... Videos can be up to 10 minutes long." */
export const VEED_PRO_RATE = 0.18;
/** VEED Dubbing: "$0.11 per second of input video." */
export const VEED_RATE = 0.11;
/** ElevenLabs Dubbing: "$0.6 per minute ... based on the closest minute after rounding upwards." */
export const ELEVEN_DUB_PER_MINUTE = 0.6;
/**
 * Seed Audio 1.5 video translation: "$0.90 per minute. A 1-minute video
 * costs $0.90." The page does not say whether part minutes are prorated, so
 * each started minute is charged in full, which is never below fal's price.
 */
export const SEED_TRANSLATE_PER_MINUTE = 0.9;

/** English names for the language codes offered below. */
const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  es: "Spanish",
  "es-ES": "Spanish (Spain)",
  "es-MX": "Spanish (Mexico)",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  "pt-BR": "Portuguese (Brazil)",
  "pt-PT": "Portuguese (Portugal)",
  nl: "Dutch",
  pl: "Polish",
  tr: "Turkish",
  ru: "Russian",
  uk: "Ukrainian",
  ar: "Arabic",
  hi: "Hindi",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  id: "Indonesian",
  vi: "Vietnamese",
  th: "Thai",
  sv: "Swedish",
  da: "Danish",
  fi: "Finnish",
  no: "Norwegian",
  cs: "Czech",
  el: "Greek",
  ro: "Romanian",
  hu: "Hungarian",
  ms: "Malay",
  fil: "Filipino",
  he: "Hebrew",
  ta: "Tamil",
};

/** Languages every VEED model accepts (a subset of its 86 and 94). */
const VEED_LANGUAGES = ["es", "en", "fr", "de", "it", "pt", "nl", "pl", "tr", "ru", "uk", "ar", "hi", "ja", "ko", "zh", "id", "vi", "th", "sv", "da", "fi", "no", "cs", "el", "ro", "hu", "ms", "fil", "he", "ta"] as const;
/** ElevenLabs Dubbing's languages, by ISO 639-1 code. */
const ELEVEN_LANGUAGES = ["es", "en", "fr", "de", "it", "pt", "nl", "pl", "tr", "ru", "uk", "ar", "hi", "ja", "ko", "zh", "id", "sv", "da", "fi", "cs", "el", "ro", "ms", "ta"] as const;
/** Seed Audio 1.5's 30 target languages. */
const SEED_LANGUAGES = [
  "es-ES", "es-MX", "en", "zh", "ja", "ko", "de", "fr", "pt-BR", "pt-PT", "it", "ru", "nl", "pl", "tr", "sv",
  "ar", "hi", "th", "id", "vi", "ms", "fil", "fi", "da", "no", "cs", "hu", "el", "ro",
] as const;

const languageField = (codes: readonly string[], def: string): ToolField => ({
  kind: "select",
  name: "language",
  label: "Translate to",
  options: [...codes].sort((a, b) => LANGUAGE_NAMES[a].localeCompare(LANGUAGE_NAMES[b])).map((value) => ({ value, label: LANGUAGE_NAMES[value] })),
  default: def,
});

const speechVideo = sourceVideo("Video with speech");

/** VEED: "8 seconds to 10 minutes long and with speech in its audio track." */
const VEED_LIMITS = { minSeconds: 8, maxSeconds: 600 };

const veedPro: ToolModel = {
  slug: "veed/dubbing/pro",
  label: "VEED Dubbing Pro",
  note: "Cloned voices and lip sync, with voices closest to the original speakers. 8 seconds to 10 minutes.",
  fields: [
    speechVideo,
    languageField(VEED_LANGUAGES, "es"),
    { kind: "number", name: "likeness", label: "Voice likeness", min: 0, max: 10, step: 1, default: 7, unit: "/10" },
  ],
  build: (v) => ({ video_url: s(v.video), target_language: s(v.language, "es"), voice_cloning_strength: n(v.likeness, 7) }),
  estimate: (_v, m) => ({ usd: videoSeconds(m) * VEED_PRO_RATE }),
  check: videoCheck(VEED_LIMITS),
};

const veed: ToolModel = {
  slug: "veed/dubbing",
  label: "VEED Dubbing",
  note: "Translated speech in cloned voices, with lip sync. 8 seconds to 10 minutes.",
  fields: [speechVideo, languageField(VEED_LANGUAGES, "es")],
  build: (v) => ({ video_url: s(v.video), target_language: s(v.language, "es") }),
  estimate: (_v, m) => ({ usd: videoSeconds(m) * VEED_RATE }),
  check: videoCheck(VEED_LIMITS),
};

const eleven: ToolModel = {
  slug: "fal-ai/elevenlabs/dubbing",
  label: "ElevenLabs Dubbing",
  note: "Translated speech in voices like the original speakers. Billed per started minute; no lip sync.",
  fields: [speechVideo, languageField(ELEVEN_LANGUAGES, "es")],
  build: (v) => ({ video_url: s(v.video), target_lang: s(v.language, "es"), highest_resolution: true }),
  estimate: (_v, m) => ({ usd: startedMinutes(m) * ELEVEN_DUB_PER_MINUTE }),
};

/** Seed Audio: "mp4 or mov, 4-360s, 12-60fps, aspect ratio 0.4-2.5, 172800-2086876 total pixels". */
const SEED_LIMITS = { minSeconds: 4, maxSeconds: 360, minFps: 12, maxFps: 60, minAspect: 0.4, maxAspect: 2.5, minPixels: 172_800, maxPixels: 2_086_876, formats: MP4_MOV };

const seed: ToolModel = {
  slug: "bytedance/seed-audio-1.5/video-translation",
  label: "Seed Audio 1.5",
  note: "ByteDance. Translates English or Chinese speech, in MP4 or MOV videos from 4 seconds to 6 minutes.",
  fields: [speechVideo, languageField(SEED_LANGUAGES, "es-ES")],
  build: (v) => ({ video_url: s(v.video), target_language: s(v.language, "es-ES") }),
  estimate: (_v, m) => ({ usd: startedMinutes(m) * SEED_TRANSLATE_PER_MINUTE }),
  check: videoCheck(SEED_LIMITS),
};

export const VIDEO_DUBBING_MODELS: ToolModel[] = [veedPro, veed, eleven, seed];
