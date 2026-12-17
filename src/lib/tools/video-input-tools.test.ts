import { describe, expect, it } from "vitest";
import { estimateFalUsd, type FalUnit } from "../pricing";
import { DOCUMENTED_PRICES } from "../../../scripts/lib/documented-prices";
import { FAL_TOOLS, getToolModel, type MediaFrame, type Measured, type Values } from "./fal-tools";
import { ltxFrames, ltxMegapixelUsd, ltxSize } from "./models/extend-video";

/* The tools that take a video in: edit, extend, motion transfer, swap, sound effects, translation. */

const PORTRAIT_720: MediaFrame = { width: 720, height: 1280, fps: 30 };

/** A measured source video, and optionally a measured image. */
function clip(seconds: number, frame: MediaFrame = PORTRAIT_720, image?: MediaFrame): Measured {
  return {
    mediaSeconds: { video: seconds, ...(image ? { image: 0 } : {}) },
    mediaKinds: { video: "video", ...(image ? { image: "image" as const } : {}) },
    mediaFrames: { video: frame, ...(image ? { image } : {}) },
  };
}

function model(toolId: string, slug: string) {
  const m = getToolModel(FAL_TOOLS[toolId], slug);
  expect(m.slug, `${toolId} offers ${slug}`).toBe(slug);
  return m;
}

/** fal's dollar cost for a run, through the model's estimate and its documented price row. */
function usd(toolId: string, slug: string, values: Values, measured: Measured): number {
  const row = DOCUMENTED_PRICES[slug];
  expect(row, `documented price for ${slug}`).toBeDefined();
  return estimateFalUsd(row.unit as FalUnit, row.unitPriceUsd, model(toolId, slug).estimate(values, measured));
}

const check = (toolId: string, slug: string, values: Values, measured: Measured) => model(toolId, slug).check?.(values, measured) ?? {};
const mp4 = { video: "https://x/clip.mp4" };

describe("edit video: prices match fal's model pages", () => {
  it("Kling 4.0 bills input + output seconds: a 5 s source at 1080p is 10 x $0.141", () => {
    expect(usd("ai-video-edit", "kling/v4/video-to-video/edit", { resolution: "1080p" }, clip(5))).toBeCloseTo(1.41, 10);
    expect(usd("ai-video-edit", "kling/v4/video-to-video/edit", { resolution: "4k" }, clip(5))).toBeCloseTo(3.29, 10);
  });
  it("a source with a part second is billed on whole seconds, never less", () => {
    expect(usd("ai-video-edit", "kling/v4/video-to-video/edit", { resolution: "720p" }, clip(5.2))).toBeCloseTo(12 * 0.094, 10);
  });
  it("Kling 4.0 Flash: output + max(input, output), so a 5 s source is 10 x $0.063", () => {
    expect(usd("ai-video-edit", "kling/v4/flash/video-to-video", {}, clip(5))).toBeCloseTo(0.63, 10);
  });
  it("Kling O3: $0.168 per generated second; a 5 s video costs $0.84", () => {
    expect(usd("ai-video-edit", "fal-ai/kling-video/o3/pro/video-to-video/edit", {}, clip(5))).toBeCloseTo(0.84, 10);
  });
  it("Happy Wan: a 10 s source to a 10 s edit costs $4.00 at 1080p", () => {
    expect(usd("ai-video-edit", "alibaba/happy-wan/edit-video", { resolution: "1080p" }, clip(10))).toBeCloseTo(4, 10);
  });
  it("Luma Ray 3.2: per clip, $1.08 for 5 s at 720p and $4.32 for 10 s at 1080p", () => {
    expect(usd("ai-video-edit", "luma/agent/ray/v3.2/video-to-video", { duration: "5s", resolution: "720p" }, clip(5))).toBeCloseTo(1.08, 10);
    expect(usd("ai-video-edit", "luma/agent/ray/v3.2/video-to-video", { duration: "10s", resolution: "1080p" }, clip(5))).toBeCloseTo(4.32, 10);
  });
  it("Wan 2.7: $0.15/s at 1080p on output that matches the input", () => {
    expect(usd("ai-video-edit", "fal-ai/wan/v2.7/edit-video", { resolution: "1080p" }, clip(5))).toBeCloseTo(0.75, 10);
  });
  it("Grok Imagine: a 6 s 480p edit of a 6 s input costs $0.36; output stops at 8 s", () => {
    expect(usd("ai-video-edit", "xai/grok-imagine-video/edit-video", { resolution: "480p" }, clip(6))).toBeCloseTo(0.36, 10);
    expect(usd("ai-video-edit", "xai/grok-imagine-video/edit-video", { resolution: "720p" }, clip(12))).toBeCloseTo(8 * 0.07 + 12 * 0.01, 10);
  });
  it("FLUX 3 Edit Fast: $0.03 per generated second", () => {
    expect(usd("ai-video-edit", "blackforestlabs/flux-3/edit-video", {}, clip(5))).toBeCloseTo(0.15, 10);
  });
});

describe("edit video: input limits from the schemas", () => {
  it("Kling 4.0 takes 3 to 30 s at 700 px or more a side", () => {
    expect(check("ai-video-edit", "kling/v4/video-to-video/edit", mp4, clip(5))).toEqual({});
    expect(check("ai-video-edit", "kling/v4/video-to-video/edit", mp4, clip(2))).toHaveProperty("video");
    expect(check("ai-video-edit", "kling/v4/video-to-video/edit", mp4, clip(31))).toHaveProperty("video");
    expect(check("ai-video-edit", "kling/v4/video-to-video/edit", mp4, clip(5, { width: 640, height: 360, fps: 30 }))).toHaveProperty("video");
  });
  it("FLUX 3 needs an MP4 under 15 s", () => {
    expect(check("ai-video-edit", "blackforestlabs/flux-3/edit-video", { video: "https://x/clip.mov" }, clip(5))).toHaveProperty("video");
    expect(check("ai-video-edit", "blackforestlabs/flux-3/edit-video", mp4, clip(16))).toHaveProperty("video");
    expect(check("ai-video-edit", "blackforestlabs/flux-3/edit-video", mp4, clip(5))).toEqual({});
  });
  it("Wan 2.7 takes 2 to 10 s, allowing for a few frames of measuring difference", () => {
    expect(check("ai-video-edit", "fal-ai/wan/v2.7/edit-video", mp4, clip(10.03))).toEqual({});
    expect(check("ai-video-edit", "fal-ai/wan/v2.7/edit-video", mp4, clip(11))).toHaveProperty("video");
  });
  it("Kling 4.0 sends keep_audio from the toggle", () => {
    expect(model("ai-video-edit", "kling/v4/video-to-video/edit").build({ ...mp4, prompt: "x", keep: false }, clip(5))).toMatchObject({ keep_audio: false });
  });
});

describe("extend video", () => {
  it("FLUX 3: $0.53/s at 1080p for the seconds added", () => {
    expect(usd("extend-video", "blackforestlabs/flux-3/extend-video", { duration: "10", resolution: "1080p" }, clip(5))).toBeCloseTo(5.3, 10);
  });
  it("Happy Wan: extending a 10 s source by 5 s costs $3.00 at 1080p", () => {
    expect(usd("extend-video", "alibaba/happy-wan/extend-video", { duration: "5", resolution: "1080p" }, clip(10))).toBeCloseTo(3, 10);
  });
  it("PixVerse V6: 5 s at 720p costs $0.225 silent or $0.300 with audio", () => {
    expect(usd("extend-video", "fal-ai/pixverse/v6/extend", { duration: "5", resolution: "720p", audio: false }, clip(5))).toBeCloseTo(0.225, 10);
    expect(usd("extend-video", "fal-ai/pixverse/v6/extend", { duration: "5", resolution: "720p", audio: true }, clip(5))).toBeCloseTo(0.3, 10);
  });
  it("PixVerse V6 limits the prompt to 2048 bytes, not characters", () => {
    expect(check("extend-video", "fal-ai/pixverse/v6/extend", { prompt: "é".repeat(1100) }, clip(5))).toHaveProperty("prompt");
    expect(check("extend-video", "fal-ai/pixverse/v6/extend", { prompt: "e".repeat(2000) }, clip(5))).toEqual({});
  });
  it("MiniMax H3-Max Turbo bills only the requested continuation: 5 s at 768p is $0.20", () => {
    expect(usd("extend-video", "minimax/h3-max-turbo/extend-video", { duration: "5", resolution: "768P" }, clip(30))).toBeCloseTo(0.2, 10);
  });
  it("LTX-2.3 matches fal's example: 121 frames at 1280 x 720 are billed as 112 MP, $0.26964", () => {
    expect(ltxMegapixelUsd(1280, 720, 121)).toBeCloseTo(0.26964, 10);
  });
  it("LTX-2.3 sizes the output from the source, 32 px aligned, inside 1280 x 704", () => {
    expect(ltxSize(PORTRAIT_720)).toEqual({ width: 704, height: 1248 });
    expect(ltxSize({ width: 1920, height: 1080, fps: 30 })).toEqual({ width: 1248, height: 704 });
    expect(ltxSize(undefined)).toEqual({ width: 1280, height: 704 });
    expect(ltxFrames(5)).toBe(145);
    expect((ltxFrames(8) - 1) % 8).toBe(0);
  });
  it("LTX-2.3 prices the size it sends", () => {
    const built = model("extend-video", "fal-ai/ltx-2.3-quality/extend-video").build({ ...mp4, prompt: "x", duration: "5" }, clip(5));
    expect(built).toMatchObject({ resolution: { width: 704, height: 1248 }, num_frames: 145, match_input_fps: false });
    expect(usd("extend-video", "fal-ai/ltx-2.3-quality/extend-video", { duration: "5" }, clip(5))).toBeCloseTo(Math.ceil((704 * 1248 * 145) / 1e6) * 0.0024075, 10);
  });
});

describe("motion transfer and swap", () => {
  it("Kling Motion Control: $0.168/s; DreamActor 2: $0.05/s, on the motion video's length", () => {
    expect(usd("motion-transfer", "fal-ai/kling-video/v3/pro/motion-control", {}, clip(5))).toBeCloseTo(0.84, 10);
    expect(usd("motion-transfer", "fal-ai/bytedance/dreamactor/v2", {}, clip(10))).toBeCloseTo(0.5, 10);
  });
  it("Kling Motion Control allows 30 s facing like the video and 10 s like the image", () => {
    expect(check("motion-transfer", "fal-ai/kling-video/v3/pro/motion-control", { orientation: "video" }, clip(25))).toEqual({});
    expect(check("motion-transfer", "fal-ai/kling-video/v3/pro/motion-control", { orientation: "image" }, clip(12))).toHaveProperty("video");
  });
  it("DreamActor 2 reads JPG or PNG images of at least 480 px", () => {
    const portrait = { width: 1024, height: 1536, fps: null };
    expect(check("motion-transfer", "fal-ai/bytedance/dreamactor/v2", { image: "https://x/a.png" }, clip(5, PORTRAIT_720, portrait))).toEqual({});
    expect(check("motion-transfer", "fal-ai/bytedance/dreamactor/v2", { image: "https://x/a.webp" }, clip(5, PORTRAIT_720, portrait))).toHaveProperty("image");
    expect(check("motion-transfer", "fal-ai/bytedance/dreamactor/v2", { image: "https://x/a.png" }, clip(5, PORTRAIT_720, { width: 400, height: 600, fps: null }))).toHaveProperty("image");
  });
  it("PixVerse Swap: $0.20 per 720p clip up to 5 s, doubled above 5 s, clips up to 10 s", () => {
    expect(usd("face-swap-video", "fal-ai/pixverse/swap", { resolution: "720p" }, clip(5))).toBeCloseTo(0.2, 10);
    expect(usd("face-swap-video", "fal-ai/pixverse/swap", { resolution: "720p" }, clip(8))).toBeCloseTo(0.4, 10);
    expect(usd("face-swap-video", "fal-ai/pixverse/swap", { resolution: "360p" }, clip(5))).toBeCloseTo(0.15, 10);
    expect(check("face-swap-video", "fal-ai/pixverse/swap", mp4, clip(11))).toHaveProperty("video");
  });
});

describe("sound effects for a video", () => {
  it("Mirelo: $0.015 per second of one sample, over the whole video", () => {
    expect(usd("video-to-sound-effects", "mirelo-ai/sfx2.0/video-to-audio", {}, clip(10))).toBeCloseTo(0.15, 10);
    expect(model("video-to-sound-effects", "mirelo-ai/sfx2.0/video-to-audio").build(mp4, clip(10))).toMatchObject({ duration: 10, num_samples: 1 });
  });
  it("Sonilo: $0.009 per second; Kling: $0.035 per video", () => {
    expect(usd("video-to-sound-effects", "sonilo/v1.1/video-to-sound-effects", {}, clip(10))).toBeCloseTo(0.09, 10);
    expect(usd("video-to-sound-effects", "fal-ai/kling-video/video-to-audio", {}, clip(10))).toBeCloseTo(0.035, 10);
  });
  it("Kling sends empty prompts as null, so its car-race defaults never apply", () => {
    expect(model("video-to-sound-effects", "fal-ai/kling-video/video-to-audio").build(mp4, clip(10))).toMatchObject({ sound_effect_prompt: null, background_music_prompt: null });
  });
});

describe("video translation", () => {
  it("VEED: a 60 s video costs $6.60, Pro $10.80", () => {
    expect(usd("video-dubbing", "veed/dubbing", {}, clip(60))).toBeCloseTo(6.6, 10);
    expect(usd("video-dubbing", "veed/dubbing/pro", {}, clip(60))).toBeCloseTo(10.8, 10);
  });
  it("ElevenLabs rounds up to the minute: 61 s costs $1.20", () => {
    expect(usd("video-dubbing", "fal-ai/elevenlabs/dubbing", {}, clip(61))).toBeCloseTo(1.2, 10);
    expect(usd("video-dubbing", "fal-ai/elevenlabs/dubbing", {}, clip(60))).toBeCloseTo(0.6, 10);
  });
  it("Seed Audio: a 1 minute video costs $0.90, and each started minute is charged", () => {
    expect(usd("video-dubbing", "bytedance/seed-audio-1.5/video-translation", {}, clip(60))).toBeCloseTo(0.9, 10);
    expect(usd("video-dubbing", "bytedance/seed-audio-1.5/video-translation", {}, clip(10))).toBeCloseTo(0.9, 10);
  });
  it("VEED needs at least 8 s of video", () => {
    expect(check("video-dubbing", "veed/dubbing", mp4, clip(5))).toHaveProperty("video");
    expect(check("video-dubbing", "veed/dubbing", mp4, clip(8))).toEqual({});
  });
});
