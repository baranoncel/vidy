import { SHOWCASE_CDN } from "./showcase-cdn";
import type { Settings } from "./showcase";

/**
 * Real tracks made with the AI music generator, one per model, run end to end
 * through the app on 2026-12-19 with exactly these prompts and settings.
 */
export interface AudioExample {
  id: string;
  toolId: string;
  title: string;
  prompt: string;
  /** fal model slug that made it. */
  model: string;
  /** Other form values, lyrics included, so "Use this prompt" fills the form. */
  settings: Settings;
  src: string;
  seconds: number;
}

const track = (folder: string) => `${SHOWCASE_CDN}/music-${folder}/audio-v1.mp3`;

export const AUDIO_EXAMPLES: AudioExample[] = [
  {
    id: "music-lyria-3-5",
    toolId: "ai-music-generator",
    title: "Summer road trip song",
    prompt: "An indie pop song with a female vocal about a summer road trip, bright guitars, 110 bpm",
    model: "google/lyria-3.5",
    settings: {},
    src: track("lyria-3-5"),
    seconds: 178,
  },
  {
    id: "music-mureka-v9-5",
    toolId: "ai-music-generator",
    title: "R&B ballad with your lyrics",
    prompt: "Warm R&B ballad, slow groove, electric piano and soft drums",
    model: "mureka/v9.5/generate/song",
    settings: { lyrics: "[verse]\nCity lights are fading slow\n[chorus]\nStay with me, don't let go", voice: "female", length: "auto" },
    src: track("mureka-v9-5"),
    seconds: 211,
  },
  {
    id: "music-minimax-music-3",
    toolId: "ai-music-generator",
    title: "Acoustic pop hook",
    prompt: "Acoustic pop, 96 bpm, soft female lead, fingerpicked guitar",
    model: "minimax/music-3",
    settings: { lyrics: "[verse]\nMorning light on the empty street\n[chorus]\nWe keep on moving to the beat", length: 15 },
    src: track("minimax-music-3"),
    seconds: 15,
  },
  {
    id: "music-elevenlabs-music-2-5",
    toolId: "ai-music-generator",
    title: "Lo-fi bed for a cooking video",
    prompt: "Upbeat lo-fi hip hop with warm keys and vinyl crackle",
    model: "elevenlabs/music/v2.5",
    settings: { length: 10, instrumental: true },
    src: track("elevenlabs-music-2-5"),
    seconds: 10,
  },
  {
    id: "music-sonilo-1-1",
    toolId: "ai-music-generator",
    title: "Trailer drums and strings",
    prompt: "Driving cinematic trailer music with big drums and strings",
    model: "sonilo/v1.1/text-to-music",
    settings: { length: 10 },
    src: track("sonilo-1-1"),
    seconds: 10,
  },
  {
    id: "music-stable-audio-3",
    toolId: "ai-music-generator",
    title: "Calm ambient pads",
    prompt: "Ambient synth pads with a soft pulse, calm and cinematic",
    model: "fal-ai/stable-audio-3/medium/text-to-audio",
    settings: { length: 10 },
    src: track("stable-audio-3"),
    seconds: 10,
  },
];

export const audioExamplesFor = (toolId: string): AudioExample[] => AUDIO_EXAMPLES.filter((e) => e.toolId === toolId);
