/**
 * Covers for tools whose results are sound or text, which a picture cannot show by itself.
 * Each is drawn from a real run of that tool on 2026-12-17 or earlier: the waveform of the real
 * output, the real word timings of a transcript, a crop of a real 4x upscale beside its input.
 * The sound files carry that real output as their soundtrack.
 *
 * The free browser tools get the same ffmpeg operation they run, applied to a real showcase clip
 * (the compressor at its own "balanced" bitrate: 5.1 MB to 1.2 MB).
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
    // Re-made 2026-12-17: the old input was already sharp. This one was shrunk to 220 x 296 first.
    poster: `${CDN}/image-upscaler-v2.jpg`,
    caption: "A photo shrunk to 220 x 296, then upscaled 4x to 880 x 1184. Left the input, right the result.",
  },
  "trim-video": { ...SIZE, quoted: false, video: `${CDN}/free-trim-video.mp4`, poster: `${CDN}/free-trim-video.jpg`, caption: "A surfing clip with a start and an end set." },
  "mute-video": { ...SIZE, quoted: false, video: `${CDN}/free-mute-video.mp4`, poster: `${CDN}/free-mute-video.jpg`, caption: "A clip with its soundtrack taken out." },
  "crop-video": { ...SIZE, quoted: false, video: `${CDN}/free-crop-video.mp4`, poster: `${CDN}/free-crop-video.jpg`, caption: "A widescreen clip cropped to portrait." },
  "resize-video": { ...SIZE, quoted: false, video: `${CDN}/free-resize-video.mp4`, poster: `${CDN}/free-resize-video.jpg`, caption: "One clip resized to 16:9, 9:16 and 1:1." },
  "rotate-video": { ...SIZE, quoted: false, video: `${CDN}/free-rotate-video.mp4`, poster: `${CDN}/free-rotate-video.jpg`, caption: "A sideways clip turned upright." },
  "flip-video": { ...SIZE, quoted: false, video: `${CDN}/free-flip-video.mp4`, poster: `${CDN}/free-flip-video.jpg`, caption: "A clip mirrored left to right." },
  "change-video-speed": { ...SIZE, quoted: false, video: `${CDN}/free-change-video-speed.mp4`, poster: `${CDN}/free-change-video-speed.jpg`, caption: "The same clip at normal and double speed." },
  "video-converter": { ...SIZE, quoted: false, video: `${CDN}/free-video-converter.mp4`, poster: `${CDN}/free-video-converter.jpg`, caption: "A clip converted between MP4, WebM and MOV." },
  "mp4-to-webm": { ...SIZE, quoted: false, video: `${CDN}/free-mp4-to-webm.mp4`, poster: `${CDN}/free-mp4-to-webm.jpg`, caption: "An MP4 clip converted to WebM." },
  "webm-to-mp4": { ...SIZE, quoted: false, video: `${CDN}/free-webm-to-mp4.mp4`, poster: `${CDN}/free-webm-to-mp4.jpg`, caption: "A WebM clip converted to MP4." },
  "mov-to-mp4": { ...SIZE, quoted: false, video: `${CDN}/free-mov-to-mp4.mp4`, poster: `${CDN}/free-mov-to-mp4.jpg`, caption: "A MOV clip converted to MP4." },
  "video-compressor": { ...SIZE, quoted: false, video: `${CDN}/free-video-compressor.mp4`, poster: `${CDN}/free-video-compressor.jpg`, caption: "A 5.1 MB clip compressed to 1.2 MB." },
  "video-to-mp3": { ...SIZE, quoted: false, video: `${CDN}/free-video-to-mp3.mp4`, poster: `${CDN}/free-video-to-mp3.jpg`, caption: "The sound of a clip saved as MP3." },
  "extract-audio": { ...SIZE, quoted: false, video: `${CDN}/free-extract-audio.mp4`, poster: `${CDN}/free-extract-audio.jpg`, caption: "The soundtrack of a clip saved on its own." },
  "audio-converter": { ...SIZE, quoted: false, video: `${CDN}/free-audio-converter.mp4`, poster: `${CDN}/free-audio-converter.jpg`, caption: "A WAV file converted to MP3." },
  "video-to-gif": { ...SIZE, quoted: false, video: `${CDN}/free-video-to-gif.mp4`, poster: `${CDN}/free-video-to-gif.jpg`, caption: "A clip turned into a 12 fps GIF." },
  "video-to-image": { ...SIZE, quoted: false, video: `${CDN}/free-video-to-image.mp4`, poster: `${CDN}/free-video-to-image.jpg`, caption: "One frame of a clip saved at full resolution." },
  "image-converter": { ...SIZE, quoted: false, poster: `${CDN}/free-image-converter.jpg`, caption: "A PNG converted to WebP." },
};
