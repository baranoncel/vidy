/**
 * Covers for tools whose results are sound or text, which a picture cannot show by itself.
 * Each is drawn from a real run of that tool on 2026-12-17 or earlier: the waveform of the real
 * output, the real word timings of a transcript, a crop of a real 2x upscale beside its input.
 * The sound files carry that real output as their soundtrack.
 */
export interface ToolCover {
  poster: string;
  width: number;
  height: number;
  /** A short silent loop; the poster shows until it plays. */
  video?: string;
  /** The same loop with the real result as its soundtrack. */
  sound?: string;
  /** What the run was asked for, shown under the hero. */
  caption: string;
  /** The caption is the prompt itself, shown in quotes. */
  quoted: boolean;
}

const CDN = "https://cdn.vidy.ai/site/tool-covers";
const SIZE = { width: 600, height: 800 } as const;

export const TOOL_COVERS: Readonly<Record<string, ToolCover>> = {
  "text-to-speech": {
    ...SIZE,
    quoted: true,
    video: `${CDN}/tts.mp4`,
    sound: `${CDN}/tts-sound.mp4`,
    poster: `${CDN}/tts.jpg`,
    caption: "What do honeybees have to do with your apples? As they gather nectar, pollen sticks to their hairs.",
  },
  "ai-music-generator": {
    ...SIZE,
    quoted: true,
    video: `${CDN}/music.mp4`,
    sound: `${CDN}/music-sound.mp4`,
    poster: `${CDN}/music.jpg`,
    caption: "Warm lo-fi hip hop beat with soft Rhodes piano, dusty drums and vinyl crackle, relaxed late-night mood, 80 bpm",
  },
  "sound-effects-generator": {
    ...SIZE,
    quoted: true,
    video: `${CDN}/sfx.mp4`,
    sound: `${CDN}/sfx-sound.mp4`,
    poster: `${CDN}/sfx.jpg`,
    caption: "Heavy wooden door creaking slowly open in a stone hallway, with a soft echo",
  },
  "clean-audio": {
    ...SIZE,
    quoted: false,
    video: `${CDN}/clean-v2.mp4`,
    sound: `${CDN}/clean-sound.mp4`,
    poster: `${CDN}/clean-v2.jpg`,
    caption: "A man talking to the camera on a busy sidewalk. The traffic, horns and crowd come out, his voice stays.",
  },
  transcribe: {
    ...SIZE,
    quoted: false,
    video: `${CDN}/transcribe.mp4`,
    sound: `${CDN}/transcribe-sound.mp4`,
    poster: `${CDN}/transcribe.jpg`,
    caption: "A narrated clip turned into text, every word with its own timing.",
  },
  "image-upscaler": {
    ...SIZE,
    quoted: false,
    poster: `${CDN}/image-upscaler.jpg`,
    caption: "A portrait upscaled 2x, from 768 x 1360 to 1536 x 2720. Left the input, right the result.",
  },
};
