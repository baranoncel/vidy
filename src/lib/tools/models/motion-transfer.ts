/**
 * Motion transfer: a character image moves like the person in a reference
 * video. Prices are fal's list prices from each model page
 * (https://fal.ai/models/<slug>/llms.txt, "## Pricing", checked 2026-12-17);
 * the DB row for each slug is per_usd at 1.0. Both bill per second of the
 * generated video, which follows the motion video's length.
 */
import type { Measured, ToolModel, Values } from "../fal-tools";
import { b, media, prompt, s } from "../field-helpers";
import { sourceVideo, videoLimitError, wholeSeconds } from "./video-input";

/** Kling 3.0 Pro Motion Control: "$0.168 per seconds". */
export const KLING_MOTION_RATE = 0.168;
/** DreamActor 2: "$0.05 per seconds". */
export const DREAMACTOR_RATE = 0.05;

const characterImage = media("image", "Character image", ["image"], { hint: "The person or character to animate, with the whole body or upper body visible." });
const motionVideo = sourceVideo("Motion video", "A clip of someone moving. The character copies this motion.");

/** Kling: "10s max for 'image', 30s max for 'video'" orientation. */
const KLING_MAX_SECONDS: Record<string, number> = { video: 30, image: 10 };

const kling: ToolModel = {
  slug: "fal-ai/kling-video/v3/pro/motion-control",
  label: "Kling 3.0 Motion Control",
  note: "Kling copies body motion onto your character. Up to 30 seconds, keeps the video's sound.",
  fields: [
    characterImage,
    motionVideo,
    {
      kind: "select",
      name: "orientation",
      label: "Facing",
      options: [
        { value: "video", label: "Like the video, up to 30 s" },
        { value: "image", label: "Like the image, up to 10 s" },
      ],
      default: "video",
    },
    { kind: "toggle", name: "keep", label: "Keep the video's sound", default: true },
    prompt({ required: false, label: "Scene (optional)", maxLength: 2500, rows: 2, placeholder: "On a beach at sunset" }),
  ],
  build: (v) => ({
    image_url: s(v.image),
    video_url: s(v.video),
    character_orientation: s(v.orientation, "video"),
    keep_original_sound: b(v.keep, true),
    ...(s(v.prompt) ? { prompt: s(v.prompt) } : {}),
  }),
  estimate: (_v, m) => ({ usd: wholeSeconds(m) * KLING_MOTION_RATE }),
  check: (v: Values, m: Measured): Record<string, string> => {
    const error = videoLimitError(v, m, { maxSeconds: KLING_MAX_SECONDS[s(v.orientation, "video")] ?? 10 });
    return error ? { video: error } : {};
  },
};

/** DreamActor image: JPEG or PNG, at least 480 x 480 (larger images are scaled down). */
const DREAMACTOR_IMAGE = /\.(jpe?g|png)$/i;
const DREAMACTOR_MIN_IMAGE_SIDE = 480;

const dreamactor: ToolModel = {
  slug: "fal-ai/bytedance/dreamactor/v2",
  label: "DreamActor 2",
  note: "ByteDance copies motion, expressions and lip movement. Works with people, cartoons and pets. Up to 30 seconds.",
  fields: [characterImage, motionVideo],
  // The first second of the output is a transition; fal's default cuts it.
  build: (v) => ({ image_url: s(v.image), video_url: s(v.video), trim_first_second: true }),
  estimate: (_v, m) => ({ usd: wholeSeconds(m) * DREAMACTOR_RATE }),
  check: (v: Values, m: Measured) => {
    const errors: Record<string, string> = {};
    // Driving video: up to 30 s, between 200 x 200 and 2048 x 1440.
    const video = videoLimitError(v, m, { maxSeconds: 30, minSide: 200, maxLongSide: 2048, maxShortSide: 1440 });
    if (video) errors.video = video;
    const image = s(v.image);
    const frame = m.mediaFrames?.image;
    if (image && !DREAMACTOR_IMAGE.test(image)) errors.image = "DreamActor reads JPG or PNG images.";
    else if (frame && Math.min(frame.width, frame.height) < DREAMACTOR_MIN_IMAGE_SIDE) errors.image = "The image must be at least 480 pixels on each side.";
    return errors;
  },
};

export const MOTION_TRANSFER_MODELS: ToolModel[] = [kling, dreamactor];
