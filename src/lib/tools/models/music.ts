/**
 * Music models for the AI music generator (checked 2026-12-17). Prices are
 * fal's documented rates (https://fal.ai/models/<slug>/llms.txt, "## Pricing"):
 *   - ElevenLabs Music v1 and 2.5: $0.60 per started minute of output.
 *   - Lyria 3.5: $0.10 per generation (per_generation row).
 *   - MiniMax Music 3: $0.002 per second (per_second row); the length is an
 *     upper bound, so the quote is the most a run can cost.
 *   - Mureka V9.5 song: $0.15 with lyrics, $0.50 from a prompt alone (per_usd row).
 *   - Stable Audio 3 Medium: $0.0376 per track at any length (per_usd row).
 *   - Sonilo 1.1: $0.0025 per second, under 10 s billed as 10 s (per_second row).
 *
 * A model is offered only after one real run on fal and once production has
 * its fal_model price row (a model without one shows in the picker but cannot
 * run). All six newer models ran end to end through the app on 2026-12-19
 * (charge, fal run, stored result, all audible), each charged exactly its
 * documented price: Sonilo 1.1 10 s (AAC), Stable Audio 3 10 s, MiniMax
 * Music 3 15 s, Lyria 3.5 a 2 min 58 s song (62 s on an earlier run, so its
 * length varies), Mureka V9.5 3 min 31 s, ElevenLabs Music 2.5 10 s.
 */
import type { ToolModel } from "../fal-tools";
import { b, n, prompt, s, select } from "../field-helpers";

const MUSIC_PROMPT = "Upbeat lo-fi hip hop with warm keys and vinyl crackle, for a cooking video";
const LYRICS_PLACEHOLDER = "[verse]\nMorning light on the empty street\n[chorus]\nWe keep on moving to the beat";
const MUREKA_WITH_LYRICS = 0.15;
const MUREKA_PROMPT_ONLY = 0.5;
const STABLE_AUDIO_TRACK = 0.0376;
const SONILO_MIN_SECONDS = 10;

const lengthField = (max: number, def = 30) => ({ kind: "number" as const, name: "length", label: "Length", min: 10, max, step: 5, default: def, unit: "s" });
const instrumentalField = { kind: "toggle" as const, name: "instrumental", label: "Instrumental only", default: true };

function elevenLabsMusic(o: { slug: string; label: string; note: string; maxSeconds: number; maxPrompt: number }): ToolModel {
  return {
    slug: o.slug,
    label: o.label,
    note: o.note,
    fields: [prompt({ placeholder: MUSIC_PROMPT, maxLength: o.maxPrompt }), lengthField(o.maxSeconds), instrumentalField],
    build: (v) => ({
      prompt: s(v.prompt),
      music_length_ms: Math.round(n(v.length, 30) * 1000),
      force_instrumental: b(v.instrumental, true),
      output_format: "mp3_44100_128",
    }),
    // Billed per started minute.
    estimate: (v) => ({ durationSeconds: Math.ceil(n(v.length, 30) / 60) * 60 }),
  };
}

const MUREKA_LENGTHS = ["auto", "120", "180", "240", "300"] as const;

const NEWER_MUSIC_MODELS: ToolModel[] = [
  elevenLabsMusic({
    slug: "elevenlabs/music/v2.5",
    label: "ElevenLabs Music 2.5",
    note: "Newer ElevenLabs model. Songs or instrumentals up to 10 minutes.",
    maxSeconds: 600,
    maxPrompt: 4100,
  }),
  {
    slug: "google/lyria-3.5",
    label: "Lyria 3.5",
    note: "Google's music model. Songs with vocals, one to three minutes long; put lyrics in the prompt.",
    fields: [
      prompt({
        maxLength: 5000,
        rows: 6,
        placeholder: "An indie pop song with a female vocal about a summer road trip, bright guitars, 110 bpm",
      }),
    ],
    build: (v) => ({ prompt: s(v.prompt) }),
    estimate: () => ({}),
  },
  {
    slug: "minimax/music-3",
    label: "MiniMax Music 3",
    note: "Sings your lyrics. Songs up to 5 minutes.",
    fields: [
      prompt({ label: "Style", maxLength: 2000, rows: 3, placeholder: "Acoustic pop, 96 bpm, soft female lead, fingerpicked guitar and piano" }),
      prompt({ name: "lyrics", label: "Lyrics", maxLength: 3000, rows: 7, placeholder: LYRICS_PLACEHOLDER }),
      { kind: "number", name: "length", label: "Up to", min: 10, max: 300, step: 5, default: 60, unit: "s" },
    ],
    build: (v) => ({ prompt: s(v.prompt), lyrics: s(v.lyrics), duration: n(v.length, 60) }),
    estimate: (v) => ({ durationSeconds: n(v.length, 60) }),
  },
  {
    slug: "mureka/v9.5/generate/song",
    label: "Mureka V9.5",
    note: "Songs of 2 to 5 minutes with a male or female voice. Cheaper with your own lyrics.",
    fields: [
      prompt({ label: "Style", maxLength: 1024, rows: 3, placeholder: "Warm R&B ballad, slow groove, electric piano and soft drums" }),
      prompt({ name: "lyrics", label: "Lyrics (optional)", required: false, maxLength: 5000, rows: 7, placeholder: LYRICS_PLACEHOLDER }),
      select("voice", "Voice", ["auto", "female", "male"], "auto", (v) => (v === "auto" ? "Any" : v[0].toUpperCase() + v.slice(1))),
      select("length", "Length", MUREKA_LENGTHS, "auto", (v) => (v === "auto" ? "Auto" : `${Number(v) / 60} min`)),
    ],
    build: (v) => {
      const lyrics = s(v.lyrics);
      const voice = s(v.voice, "auto");
      const length = s(v.length, "auto");
      return {
        prompt: s(v.prompt),
        ...(lyrics ? { lyrics } : {}),
        ...(voice !== "auto" ? { gender: voice } : {}),
        ...(length !== "auto" ? { duration: Number(length) } : {}),
        output_format: "mp3",
      };
    },
    estimate: (v) => ({ usd: s(v.lyrics) ? MUREKA_WITH_LYRICS : MUREKA_PROMPT_ONLY }),
  },
  {
    slug: "fal-ai/stable-audio-3/medium/text-to-audio",
    label: "Stable Audio 3",
    note: "Music and soundscapes up to 6 minutes, one low price at any length.",
    fields: [prompt({ placeholder: "Ambient synth pads with slow evolving textures and a soft pulse, calm and cinematic" }), lengthField(380)],
    build: (v) => ({ prompt: s(v.prompt), duration: n(v.length, 30), output_format: "mp3" }),
    estimate: () => ({ usd: STABLE_AUDIO_TRACK }),
  },
  {
    slug: "sonilo/v1.1/text-to-music",
    label: "Sonilo 1.1",
    note: "Licensed, commercial-use-safe music up to 10 minutes, at the exact length you set.",
    fields: [prompt({ placeholder: "Driving cinematic trailer music with big drums and strings, rising tension" }), lengthField(600)],
    build: (v) => ({ prompt: s(v.prompt), duration: Math.round(n(v.length, 30)), num_samples: 1 }),
    estimate: (v) => ({ durationSeconds: Math.max(SONILO_MIN_SECONDS, Math.ceil(n(v.length, 30))) }),
  },
];

export const MUSIC_MODELS: ToolModel[] = [
  elevenLabsMusic({ slug: "fal-ai/elevenlabs/music", label: "ElevenLabs Music", note: "Full songs or instrumentals from a description.", maxSeconds: 180, maxPrompt: 2500 }),
  ...NEWER_MUSIC_MODELS,
];

/** Music models still waiting for their first real run (none at the moment). */
export const UNTESTED_MUSIC_MODELS: ToolModel[] = [];
