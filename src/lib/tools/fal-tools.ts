/**
 * fal tool contracts: what the user fills in, and how each value maps to a
 * specific fal endpoint's input. Shared by the browser form and the server
 * route. Every builder is checked against the endpoint's stored OpenAPI
 * schema (src/lib/tools/fal-schemas) in fal-tools.test.ts, so a renamed or
 * mistyped parameter fails CI instead of failing for a user.
 */
import type { EstimateParams } from "../pricing";
import { b, media, n, opts, prompt, s, seconds } from "./field-helpers";
import { CAMERA_ANGLE_MODELS } from "./models/camera-angle";
import { EXTEND_VIDEO_MODELS } from "./models/extend-video";
import { BACKGROUND_REMOVAL_MODELS } from "./models/image";
import { IMAGE_EDIT_MODELS } from "./models/image-edit";
import { IMAGE_GENERATION_MODELS } from "./models/image-generation";
import { FRAMES_TO_VIDEO_MODELS, IMAGE_TO_VIDEO_MODELS } from "./models/image-to-video";
import { MOTION_TRANSFER_MODELS } from "./models/motion-transfer";
import { MUSIC_MODELS, UNTESTED_MUSIC_MODELS } from "./models/music";
import { REFERENCE_TO_VIDEO_MODELS } from "./models/reference-to-video";
import { RELIGHT_MODELS } from "./models/relight";
import { STORYBOARD_MODELS } from "./models/storyboard";
import { TEXT_TO_VIDEO_MODELS } from "./models/text-to-video";
import { VIDEO_DUBBING_MODELS } from "./models/video-dubbing";
import { VIDEO_EDIT_MODELS } from "./models/video-edit";
import { VIDEO_SOUND_MODELS } from "./models/video-sound";
import { VIDEO_SWAP_MODELS } from "./models/video-swap";

export type MediaKind = "image" | "video" | "audio";
export type ToolOutput = "video" | "image" | "audio" | "transcript";
export type FieldValue = string | number | boolean | string[];
export type Values = Record<string, FieldValue | undefined>;

export type ToolField =
  | { kind: "prompt"; name: string; label: string; placeholder?: string; maxLength: number; required: boolean; rows?: number }
  | {
      kind: "media";
      name: string;
      label: string;
      accept: MediaKind[];
      required: boolean;
      multiple?: number;
      hint?: string;
      /** The model reads audio files only: a picked video is turned into an audio file in the browser before upload. */
      extractAudio?: boolean;
    }
  | { kind: "select"; name: string; label: string; options: readonly { value: string; label: string }[]; default: string }
  | { kind: "toggle"; name: string; label: string; default: boolean; hint?: string }
  | { kind: "number"; name: string; label: string; min: number; max: number; step: number; default: number; unit?: string };

/** Facts the server measures before pricing, never taken from the client. */
export interface Measured {
  /** Duration in seconds of each media field, by field name. */
  mediaSeconds: Record<string, number>;
  /** Whether each media field holds an image, video or audio file. */
  mediaKinds: Record<string, MediaKind>;
  /** Pixel size, and frame rate for video, of the first file in each image or video field. */
  mediaFrames?: Record<string, MediaFrame>;
}

export interface MediaFrame {
  width: number;
  height: number;
  fps: number | null;
}

export interface ToolModel {
  slug: string;
  label: string;
  note: string;
  fields: ToolField[];
  build: (v: Values, m: Measured) => Record<string, unknown>;
  estimate: (v: Values, m: Measured) => EstimateParams;
  /** Field errors for inputs this model cannot run or price, such as an oversized video. */
  check?: (v: Values, m: Measured) => Record<string, string>;
}

export interface FalTool {
  id: string;
  output: ToolOutput;
  /** The noun used in buttons and status text, e.g. "video". */
  noun: string;
  action: string;
  models: ToolModel[];
}

/* Topaz pricing (fal.ai/models/topaz/upscale/{image,video}/precision) ------ */

/** Image: $0.08 per started 24 megapixels of output. Stored as per_image at 0.08; this is the image count. */
const TOPAZ_IMAGE_TILE_PX = 24_000_000;
const TOPAZ_IMAGE_MAX_OUTPUT_PX = 3 * TOPAZ_IMAGE_TILE_PX;
/**
 * Video, by output size: $0.10 per 10 s at 720p, $0.20 at 1080p, $0.50 at 4K,
 * at 30 fps; 60 fps doubles (fal page, checked 2026-12-17). Stored as
 * per_second at 0.02, the 1080p rate; the tiers below are relative to it.
 */
const TOPAZ_VIDEO_720P_FACTOR = 0.1 / 0.2;
const TOPAZ_VIDEO_4K_FACTOR = 0.5 / 0.2;
const TOPAZ_VIDEO_MAX_INPUT_SIDE = 1080;
const TOPAZ_VIDEO_MAX_FPS = 60;
const FPS_TOLERANCE = 0.5;

/** Output tiles billed for an upscale. Without a measured size (client preview before upload) it assumes one tile. */
export function topazImageTiles(frame: MediaFrame | undefined, factor: number): number {
  if (!frame) return 1;
  return Math.max(1, Math.ceil((frame.width * factor * frame.height * factor) / TOPAZ_IMAGE_TILE_PX));
}

/** Multiplier on the 1080p, 30 fps per-second rate. Unknown size or rate is billed at the top tier. */
export function topazVideoRate(frame: MediaFrame | undefined): number {
  const outShortSide = frame ? Math.min(frame.width, frame.height) * 2 : Infinity;
  const tier = outShortSide <= 720 ? TOPAZ_VIDEO_720P_FACTOR : outShortSide <= 1080 ? 1 : TOPAZ_VIDEO_4K_FACTOR;
  const fps = frame?.fps ?? Infinity;
  return tier * (fps <= 30 + FPS_TOLERANCE ? 1 : 2);
}

/** Audio files ElevenLabs Scribe accepts, as listed in its 422 error. */
const SCRIBE_FORMATS = /\.(mp3|wav|m4a|ogg|flac|aac)$/i;

/* Shared option sets ------------------------------------------------------ */

const ELEVEN_VOICES = [
  "Aria", "Roger", "Sarah", "Laura", "Charlie", "George", "Callum", "River", "Liam", "Charlotte",
  "Alice", "Matilda", "Will", "Jessica", "Eric", "Chris", "Brian", "Daniel", "Lily", "Bill",
] as const;

/* Tools ------------------------------------------------------------------- */

export const FAL_TOOLS: Record<string, FalTool> = {
  "text-to-video": {
    id: "text-to-video",
    output: "video",
    noun: "video",
    action: "Generate video",
    models: TEXT_TO_VIDEO_MODELS,
  },

  "image-to-video": {
    id: "image-to-video",
    output: "video",
    noun: "video",
    action: "Animate image",
    models: IMAGE_TO_VIDEO_MODELS,
  },

  "frames-to-video": {
    id: "frames-to-video",
    output: "video",
    noun: "video",
    action: "Generate video",
    models: FRAMES_TO_VIDEO_MODELS,
  },

  "reference-to-video": {
    id: "reference-to-video",
    output: "video",
    noun: "video",
    action: "Generate video",
    models: REFERENCE_TO_VIDEO_MODELS,
  },

  "ai-video-edit": {
    id: "ai-video-edit",
    output: "video",
    noun: "video",
    action: "Edit video",
    models: VIDEO_EDIT_MODELS,
  },

  "extend-video": {
    id: "extend-video",
    output: "video",
    noun: "video",
    action: "Extend video",
    models: EXTEND_VIDEO_MODELS,
  },

  "motion-transfer": {
    id: "motion-transfer",
    output: "video",
    noun: "video",
    action: "Transfer motion",
    models: MOTION_TRANSFER_MODELS,
  },

  "face-swap-video": {
    id: "face-swap-video",
    output: "video",
    noun: "video",
    action: "Swap",
    models: VIDEO_SWAP_MODELS,
  },

  "video-to-sound-effects": {
    id: "video-to-sound-effects",
    output: "audio",
    noun: "sound track",
    action: "Generate sound",
    models: VIDEO_SOUND_MODELS,
  },

  "video-dubbing": {
    id: "video-dubbing",
    output: "video",
    noun: "video",
    action: "Translate video",
    models: VIDEO_DUBBING_MODELS,
  },

  "ai-image-generator": {
    id: "ai-image-generator",
    output: "image",
    noun: "image",
    action: "Generate image",
    models: IMAGE_GENERATION_MODELS,
  },

  "ai-image-editor": {
    id: "ai-image-editor",
    output: "image",
    noun: "image",
    action: "Edit image",
    models: IMAGE_EDIT_MODELS,
  },

  "relight-photo": {
    id: "relight-photo",
    output: "image",
    noun: "image",
    action: "Relight photo",
    models: RELIGHT_MODELS,
  },

  "ai-storyboard": {
    id: "ai-storyboard",
    output: "image",
    noun: "storyboard",
    action: "Draw storyboard",
    models: STORYBOARD_MODELS,
  },

  "change-photo-angle": {
    id: "change-photo-angle",
    output: "image",
    noun: "image",
    action: "Change angle",
    models: CAMERA_ANGLE_MODELS,
  },

  "text-to-speech": {
    id: "text-to-speech",
    output: "audio",
    noun: "voiceover",
    action: "Generate voiceover",
    models: [
      {
        slug: "fal-ai/elevenlabs/tts/multilingual-v2",
        label: "ElevenLabs Multilingual v2",
        note: "Natural voices in 29 languages.",
        fields: [
          prompt({ name: "text", label: "Script", maxLength: 5000, rows: 7, placeholder: "Paste or write the script you want read aloud." }),
          { kind: "select", name: "voice", label: "Voice", options: opts(ELEVEN_VOICES), default: "Aria" },
          { kind: "number", name: "speed", label: "Speed", min: 0.7, max: 1.2, step: 0.05, default: 1, unit: "x" },
        ],
        build: (v) => ({ text: s(v.text), voice: s(v.voice, "Aria"), speed: n(v.speed, 1) }),
        estimate: (v) => ({ numChars: Math.max(1, s(v.text).length) }),
      },
    ],
  },

  "ai-music-generator": {
    id: "ai-music-generator",
    output: "audio",
    noun: "track",
    action: "Generate music",
    models: MUSIC_MODELS,
  },

  "sound-effects-generator": {
    id: "sound-effects-generator",
    output: "audio",
    noun: "sound effect",
    action: "Generate sound",
    models: [
      {
        slug: "elevenlabs/sound-effects/v3",
        label: "ElevenLabs Sound Effects",
        note: "Up to 30 seconds per effect, with seamless loops.",
        fields: [
          prompt({ name: "text", label: "Describe the sound", maxLength: 450, rows: 3, placeholder: "Heavy wooden door creaking open in a stone hallway" }),
          { kind: "number", name: "length", label: "Length", min: 1, max: 30, step: 0.5, default: 5, unit: "s" },
          { kind: "toggle", name: "loop", label: "Make it loop", default: false, hint: "The end flows back into the start, for ambience and backgrounds." },
        ],
        build: (v) => ({ text: s(v.text), duration_seconds: n(v.length, 5), loop: b(v.loop, false), output_format: "mp3_44100_128" }),
        estimate: (v) => ({ durationSeconds: n(v.length, 5) }),
      },
    ],
  },

  "lip-sync": {
    id: "lip-sync",
    output: "video",
    noun: "video",
    action: "Sync lips",
    models: [
      {
        slug: "fal-ai/sync-lipsync/v2",
        label: "Sync Lipsync 2",
        note: "Matches mouth movement in a video to new audio.",
        fields: [
          media("video", "Video with a face", ["video"]),
          media("audio", "New audio", ["audio"]),
          {
            kind: "select",
            name: "mode",
            label: "If lengths differ",
            options: [
              { value: "cut_off", label: "Cut to the shorter one" },
              { value: "loop", label: "Loop the video" },
              { value: "bounce", label: "Play the video back and forth" },
            ],
            default: "cut_off",
          },
        ],
        build: (v) => ({ video_url: s(v.video), audio_url: s(v.audio), sync_mode: s(v.mode, "cut_off") }),
        // Billed on output length, which follows the audio in every mode we offer.
        estimate: (_v, m) => ({ durationSeconds: Math.max(seconds(m, "audio"), 1) }),
      },
    ],
  },

  "talking-avatar": {
    id: "talking-avatar",
    output: "video",
    noun: "video",
    action: "Make it talk",
    models: [
      {
        slug: "fal-ai/kling-video/ai-avatar/v2/standard",
        label: "Kling AI Avatar",
        note: "Turns a portrait photo and a voice track into a talking video.",
        fields: [
          media("image", "Portrait photo", ["image"]),
          media("audio", "Voice track", ["audio"]),
          prompt({ required: false, label: "Direction (optional)", maxLength: 500, rows: 2, placeholder: "Calm, friendly, looks at the camera" }),
        ],
        build: (v) => ({ image_url: s(v.image), audio_url: s(v.audio), ...(s(v.prompt) ? { prompt: s(v.prompt) } : {}) }),
        estimate: (_v, m) => ({ durationSeconds: Math.max(seconds(m, "audio"), 1) }),
      },
    ],
  },

  "video-upscaler": {
    id: "video-upscaler",
    output: "video",
    noun: "video",
    action: "Upscale video",
    models: [
      {
        slug: "topaz/upscale/video/precision",
        label: "Topaz Proteus",
        note: "Doubles resolution and recovers detail. Up to 1080p and 60 fps in.",
        fields: [media("video", "Video", ["video"])],
        // H.264 so the result plays in every browser; fal's default is H.265.
        build: (v) => ({ video_url: s(v.video), upscale_factor: 2, H264_output: true }),
        estimate: (_v, m) => ({ durationSeconds: Math.max(seconds(m, "video"), 1) * topazVideoRate(m.mediaFrames?.video) }),
        check: (_v, m): Record<string, string> => {
          const f = m.mediaFrames?.video;
          if (!f) return {};
          if (Math.min(f.width, f.height) > TOPAZ_VIDEO_MAX_INPUT_SIDE) return { video: "Videos can be up to 1080p. This one is larger." };
          if (f.fps !== null && f.fps > TOPAZ_VIDEO_MAX_FPS + FPS_TOLERANCE) return { video: "Videos can be up to 60 frames per second." };
          return {};
        },
      },
    ],
  },

  "image-upscaler": {
    id: "image-upscaler",
    output: "image",
    noun: "image",
    action: "Upscale image",
    models: [
      {
        slug: "topaz/upscale/image/precision",
        label: "Topaz Gigapixel",
        note: "Sharpens and enlarges photos and illustrations.",
        fields: [
          media("image", "Image", ["image"]),
          { kind: "select", name: "factor", label: "Enlarge", options: [{ value: "2", label: "2x" }, { value: "4", label: "4x" }], default: "2" },
        ],
        build: (v) => ({ image_url: s(v.image), upscale_factor: Number(s(v.factor, "2")), output_format: "png" }),
        estimate: (v, m) => ({ numImages: topazImageTiles(m.mediaFrames?.image, Number(s(v.factor, "2"))) }),
        check: (v, m): Record<string, string> => {
          const f = m.mediaFrames?.image;
          if (!f) return {};
          const factor = Number(s(v.factor, "2"));
          return f.width * factor * f.height * factor > TOPAZ_IMAGE_MAX_OUTPUT_PX ? { image: "The result would be too large. Use 2x or a smaller image." } : {};
        },
      },
    ],
  },

  "background-remover": {
    id: "background-remover",
    output: "image",
    noun: "image",
    action: "Remove background",
    models: [
      ...BACKGROUND_REMOVAL_MODELS,
      {
        slug: "fal-ai/bria/background/remove",
        label: "Bria RMBG 2.0",
        note: "Clean cut-outs with a transparent background.",
        fields: [media("image", "Image", ["image"])],
        build: (v) => ({ image_url: s(v.image) }),
        estimate: () => ({}),
      },
    ],
  },

  "video-background-remover": {
    id: "video-background-remover",
    output: "video",
    noun: "video",
    action: "Remove background",
    models: [
      {
        slug: "fal-ai/birefnet/v2/video",
        label: "BiRefNet v2",
        note: "Outputs a transparent WebM you can place over any background.",
        fields: [media("video", "Video", ["video"])],
        build: (v) => ({ video_url: s(v.video), video_output_type: "VP9 (.webm)", model: "General Use (Light)" }),
        estimate: (_v, m) => ({ durationSeconds: Math.max(seconds(m, "video"), 1), computeSeconds: Math.max(seconds(m, "video"), 1) * 3 }),
      },
    ],
  },

  "clean-audio": {
    id: "clean-audio",
    output: "audio",
    noun: "audio",
    action: "Clean audio",
    models: [
      {
        slug: "fal-ai/elevenlabs/audio-isolation",
        label: "ElevenLabs Voice Isolator",
        note: "Removes background noise and keeps the voice.",
        fields: [media("source", "Audio or video", ["audio", "video"])],
        build: (v, m) => (m.mediaKinds.source === "video" ? { video_url: s(v.source) } : { audio_url: s(v.source) }),
        estimate: (_v, m) => ({ durationSeconds: Math.max(seconds(m, "source"), 1) }),
      },
    ],
  },

  transcribe: {
    id: "transcribe",
    output: "transcript",
    noun: "transcript",
    action: "Transcribe",
    models: [
      {
        slug: "fal-ai/elevenlabs/speech-to-text",
        label: "ElevenLabs Scribe",
        note: "Word-level timestamps and speaker labels in 99 languages.",
        fields: [
          media("source", "Audio or video", ["audio", "video"], { extractAudio: true }),
          { kind: "toggle", name: "speakers", label: "Label speakers", default: true },
        ],
        build: (v) => ({ audio_url: s(v.source), diarize: b(v.speakers, true), tag_audio_events: false }),
        estimate: (_v, m) => ({ durationSeconds: Math.max(seconds(m, "source"), 1) }),
        // fal answers 422 for any other file type, including video (checked 2026-12-16).
        check: (v): Record<string, string> => (!s(v.source) || SCRIBE_FORMATS.test(s(v.source)) ? {} : { source: "Pick the file again so we can take the sound out of it." }),
      },
    ],
  },
};

/**
 * Models that are written and checked against their fal schemas but not
 * offered yet, because none has had its one real run on fal. The contract
 * tests cover them; the tools, the seed script and the app do not see them.
 */
export const UNTESTED_TOOL_MODELS: { toolId: string; model: ToolModel }[] = UNTESTED_MUSIC_MODELS.map((model) => ({ toolId: "ai-music-generator", model }));

export function getFalTool(id: string): FalTool | null {
  return Object.prototype.hasOwnProperty.call(FAL_TOOLS, id) ? FAL_TOOLS[id] : null;
}

export function getToolModel(tool: FalTool, slug?: string | null): ToolModel {
  return tool.models.find((m) => m.slug === slug) ?? tool.models[0];
}

export function mediaFields(model: ToolModel): Extract<ToolField, { kind: "media" }>[] {
  return model.fields.filter((f): f is Extract<ToolField, { kind: "media" }> => f.kind === "media");
}

export function defaultValues(model: ToolModel): Values {
  const out: Values = {};
  for (const f of model.fields) {
    if (f.kind === "select" || f.kind === "toggle" || f.kind === "number") out[f.name] = f.default;
  }
  return out;
}

/* Validation (browser and server) ---------------------------------------- */

export interface ValidationResult {
  values: Values;
  errors: Record<string, string>;
}

/**
 * Coerce and check raw form values against a model's fields. Unknown keys
 * are dropped. Media values must be https URLs; the server additionally
 * checks that they point at the user's own uploads.
 */
export function validateValues(model: ToolModel, raw: Record<string, unknown>): ValidationResult {
  const values: Values = {};
  const errors: Record<string, string> = {};
  const isUrl = (u: unknown) => typeof u === "string" && /^https:\/\/[^\s]+$/.test(u);

  for (const f of model.fields) {
    const v = raw[f.name];
    switch (f.kind) {
      case "prompt": {
        const text = typeof v === "string" ? v.trim() : "";
        if (f.required && !text) errors[f.name] = `${f.label} is required.`;
        else if (text.length > f.maxLength) errors[f.name] = `${f.label} is too long (max ${f.maxLength} characters).`;
        else values[f.name] = text;
        break;
      }
      case "media": {
        const urls = (Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : [v]).filter((u) => u !== "");
        if (urls.length === 0) {
          if (f.required) errors[f.name] = `Add ${f.label.toLowerCase()}.`;
        } else if (!urls.every(isUrl)) errors[f.name] = "Upload the file again.";
        else if (urls.length > (f.multiple ?? 1)) errors[f.name] = `Up to ${f.multiple ?? 1} files.`;
        else values[f.name] = f.multiple ? (urls as string[]) : (urls[0] as string);
        break;
      }
      case "select": {
        const val = typeof v === "string" ? v : f.default;
        if (!f.options.some((o) => o.value === val)) errors[f.name] = `Pick a valid ${f.label.toLowerCase()}.`;
        else values[f.name] = val;
        break;
      }
      case "toggle":
        values[f.name] = typeof v === "boolean" ? v : f.default;
        break;
      case "number": {
        const num = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : f.default;
        if (!Number.isFinite(num) || num < f.min || num > f.max) errors[f.name] = `${f.label} must be between ${f.min} and ${f.max}.`;
        else values[f.name] = Number((Math.round(num / f.step) * f.step).toFixed(6));
        break;
      }
    }
  }
  return { values, errors };
}
