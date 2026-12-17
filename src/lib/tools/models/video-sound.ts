/**
 * Sound effects for a video: the model watches the clip and returns a sound
 * track timed to it. Prices are fal's list prices from each model page
 * (https://fal.ai/models/<slug>/llms.txt, "## Pricing", checked 2026-12-17);
 * the DB row for each slug is per_usd at 1.0.
 */
import type { ToolModel } from "../fal-tools";
import { b, prompt, s } from "../field-helpers";
import { MP4_MOV, sourceVideo, videoCheck, videoSeconds } from "./video-input";

/** Mirelo SFX 2.0: "$0.015 per second of generated audio, per sample." One sample is requested. */
export const MIRELO_RATE = 0.015;
/** Mirelo generates 1 to 600 s, "clamped to the video's length". */
export const MIRELO_MIN_SECONDS = 1;
export const MIRELO_MAX_SECONDS = 600;
/**
 * Sonilo 1.1: "$0.009 per second of output and per sample." The endpoint has
 * no sample-count input and returns one sound; "the generated audio matches
 * the video's length".
 */
export const SONILO_RATE = 0.009;
/** Kling video to audio: "$0.035 per video". */
export const KLING_V2A_USD = 0.035;

const soundPrompt = (maxLength: number) =>
  prompt({ required: false, name: "prompt", label: "Describe the sound (optional)", maxLength, rows: 2, placeholder: "Footsteps on gravel, wind, a distant dog barking" });
const keepSpeech = { kind: "toggle", name: "speech", label: "Keep the speech", default: true, hint: "Keeps voices from the original sound and adds the effects around them." } as const;

/** Seconds of sound Mirelo makes: the whole video, within its 1 to 600 s range. */
const mireloSeconds = (secs: number): number => Math.min(MIRELO_MAX_SECONDS, Math.max(MIRELO_MIN_SECONDS, Math.round(secs * 100) / 100));

const mirelo: ToolModel = {
  slug: "mirelo-ai/sfx2.0/video-to-audio",
  label: "Mirelo SFX 2.0",
  note: "Sound effects and ambience timed to the picture, with the speech kept. Videos up to 10 minutes.",
  fields: [sourceVideo(), soundPrompt(2000), keepSpeech],
  build: (v, m) => ({
    video_url: s(v.video),
    duration: mireloSeconds(videoSeconds(m)),
    num_samples: 1,
    preserve_speech: b(v.speech, true),
    upload_audio_format: "mp3",
    ...(s(v.prompt) ? { text_prompt: s(v.prompt) } : {}),
  }),
  estimate: (_v, m) => ({ usd: mireloSeconds(videoSeconds(m)) * MIRELO_RATE }),
  check: videoCheck({ minSeconds: MIRELO_MIN_SECONDS, maxSeconds: MIRELO_MAX_SECONDS }),
};

const sonilo: ToolModel = {
  slug: "sonilo/v1.1/video-to-sound-effects",
  label: "Sonilo 1.1",
  note: "Low-cost, royalty-free effects timed to what happens on screen, scene by scene.",
  fields: [sourceVideo(), soundPrompt(2000), { ...keepSpeech, default: false, hint: "Keeps the voices and drops the rest of the original sound." }],
  build: (v) => ({ video_url: s(v.video), keep_speech_vocal: b(v.speech, false), audio_format: "mp3", ...(s(v.prompt) ? { prompt: s(v.prompt) } : {}) }),
  estimate: (_v, m) => ({ usd: Math.max(videoSeconds(m), 1) * SONILO_RATE }),
};

const kling: ToolModel = {
  slug: "fal-ai/kling-video/video-to-audio",
  label: "Kling Video to Audio",
  note: "Sound effects and background music for 3 to 20 second MP4 or MOV clips, at one flat price.",
  fields: [
    sourceVideo(),
    soundPrompt(200),
    prompt({ required: false, name: "music", label: "Background music (optional)", maxLength: 200, rows: 2, placeholder: "Calm acoustic guitar" }),
    { kind: "toggle", name: "asmr", label: "ASMR detail", default: false, hint: "Brings out small, close-up sounds." },
  ],
  // The endpoint's defaults describe a car race, so empty prompts are sent as null rather than left out.
  build: (v) => ({
    video_url: s(v.video),
    sound_effect_prompt: s(v.prompt) || null,
    background_music_prompt: s(v.music) || null,
    asmr_mode: b(v.asmr, false),
  }),
  estimate: () => ({ usd: KLING_V2A_USD }),
  check: videoCheck({ minSeconds: 3, maxSeconds: 20, formats: MP4_MOV }),
};

export const VIDEO_SOUND_MODELS: ToolModel[] = [mirelo, sonilo, kling];
