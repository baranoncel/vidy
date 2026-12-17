import { describe, expect, it } from "vitest";
import { estimateFalUsd } from "../pricing";
import { FAL_TOOLS, UNTESTED_TOOL_MODELS, getToolModel, topazImageTiles, topazVideoRate, type Measured, type Values } from "./fal-tools";
import { billedMegapixels, fitWithin } from "./models/image-shared";

const frame = (width: number, height: number, fps: number | null = null) => ({ width, height, fps });
const measured = (field: string, kind: "image" | "video", f: ReturnType<typeof frame>, seconds = 0): Measured => ({
  mediaSeconds: { [field]: seconds },
  mediaKinds: { [field]: kind },
  mediaFrames: { [field]: f },
});

describe("topazImageTiles: $0.08 per started 24 MP of output", () => {
  it("bills one tile up to 24 MP of output", () => {
    expect(topazImageTiles(frame(2000, 3000), 2)).toBe(1); // 24.0 MP out
  });
  it("bills a second tile just past 24 MP", () => {
    expect(topazImageTiles(frame(2001, 3000), 2)).toBe(2);
  });
  it("counts the square of the factor", () => {
    expect(topazImageTiles(frame(2000, 3000), 4)).toBe(4); // 96 MP out
  });
  it("assumes one tile before the size is known", () => {
    expect(topazImageTiles(undefined, 4)).toBe(1);
  });
});

describe("topazVideoRate: multiplier on $0.02/s (1080p output, 30 fps)", () => {
  it("is half for output up to 720p", () => {
    expect(topazVideoRate(frame(640, 360, 30))).toBe(0.5);
  });
  it("is 1 for output up to 1080p at 30 fps", () => {
    expect(topazVideoRate(frame(960, 540, 30))).toBe(1);
  });
  it("uses the 4K rate when output passes 1080p", () => {
    expect(topazVideoRate(frame(1280, 720, 30))).toBeCloseTo(2.5);
  });
  it("uses the short side, so vertical video is tiered like landscape", () => {
    expect(topazVideoRate(frame(540, 960, 30))).toBe(1);
  });
  it("doubles above 30 fps", () => {
    expect(topazVideoRate(frame(1920, 1080, 60))).toBeCloseTo(5);
  });
  it("prices 24, 25 and 29.97 fps as 30", () => {
    for (const fps of [24, 25, 29.97]) expect(topazVideoRate(frame(960, 540, fps))).toBe(1);
  });
  it("bills unknown size or rate at the top tier", () => {
    expect(topazVideoRate(undefined)).toBeCloseTo(5);
    expect(topazVideoRate(frame(960, 540, null))).toBe(2);
  });
  it("matches fal's price: 10 s to 1080p at 30 fps costs $0.20", () => {
    const model = getToolModel(FAL_TOOLS["video-upscaler"]);
    const params = model.estimate({}, measured("video", "video", frame(960, 540, 30), 10));
    expect(estimateFalUsd("per_second", 0.02, params)).toBeCloseTo(0.2);
  });
  it("matches fal's price: 10 s to 4K at 60 fps costs $1.00", () => {
    const model = getToolModel(FAL_TOOLS["video-upscaler"]);
    const params = model.estimate({}, measured("video", "video", frame(1920, 1080, 60), 10));
    expect(estimateFalUsd("per_second", 0.02, params)).toBeCloseTo(1.0);
  });
});

describe("upscaler input limits", () => {
  const video = getToolModel(FAL_TOOLS["video-upscaler"]);
  const image = getToolModel(FAL_TOOLS["image-upscaler"]);

  it("accepts 1080p at 60 fps", () => {
    expect(video.check!({}, measured("video", "video", frame(1920, 1080, 59.94), 5))).toEqual({});
  });
  it("rejects video above 1080p", () => {
    expect(video.check!({}, measured("video", "video", frame(2560, 1440, 30), 5))).toHaveProperty("video");
  });
  it("rejects video above 60 fps", () => {
    expect(video.check!({}, measured("video", "video", frame(1280, 720, 120), 5))).toHaveProperty("video");
  });
  it("accepts an image up to 72 MP of output", () => {
    expect(image.check!({ factor: "2" }, measured("image", "image", frame(6000, 3000)))).toEqual({});
  });
  it("rejects an image whose output passes 72 MP", () => {
    expect(image.check!({ factor: "4" }, measured("image", "image", frame(3000, 2000)))).toHaveProperty("image");
  });
  it("asks for H.264 so the result plays in browsers", () => {
    expect(video.build({ video: "https://x/a.mp4" }, measured("video", "video", frame(960, 540, 30), 5))).toMatchObject({ H264_output: true });
  });
});

describe("audio and per-minute pricing matches fal's model pages", () => {
  const none: Measured = { mediaSeconds: {}, mediaKinds: {} };
  const usd = (toolId: string, slug: string, unit: Parameters<typeof estimateFalUsd>[0], price: number, values: Values) =>
    estimateFalUsd(unit, price, getToolModel(FAL_TOOLS[toolId], slug).estimate(values, none));

  it("Kling 4.0: 10 s at 4K costs 10 x $0.549", () => {
    expect(usd("text-to-video", "kling/v4/text-to-video", "per_usd", 1, { duration: "10", resolution: "4k" })).toBeCloseTo(5.49);
  });
  it("Seedance 2.5 image to video: 5 s at 1080p costs 5 x $1.164", () => {
    expect(usd("image-to-video", "bytedance/seedance-2.5/image-to-video", "per_usd", 1, { duration: "5", resolution: "1080p" })).toBeCloseTo(5.82);
  });
  it("FLUX 3.1 Video: 10 s at 4K costs 10 x $0.41", () => {
    expect(usd("text-to-video", "blackforestlabs/flux-3.1/text-to-video", "per_usd", 1, { duration: "10", resolution: "2160p" })).toBeCloseTo(4.1);
  });
  it("an unknown quality prices at the most expensive tier, never zero", () => {
    expect(usd("text-to-video", "minimax/h3/text-to-video", "per_usd", 1, { duration: "5", resolution: "8K" })).toBeCloseTo(0.8);
  });
  it("Seedream 5.5: 3 images at 2K cost 3 x $0.0525", () => {
    expect(usd("ai-image-generator", "bytedance/seedream/v5.5/text-to-image", "per_usd", 1, { count: 3, quality: "high" })).toBeCloseTo(0.1575);
  });
  it("Veo 3.1 Fast: 8 s with audio costs 8 x $0.15", () => {
    expect(usd("text-to-video", "fal-ai/veo3.1/fast", "per_second", 0.1, { duration: "8s", audio: true })).toBeCloseTo(1.2);
  });
  it("Veo 3.1 Fast: 4 s silent costs 4 x $0.10", () => {
    expect(usd("text-to-video", "fal-ai/veo3.1/fast", "per_second", 0.1, { duration: "4s", audio: false })).toBeCloseTo(0.4);
  });
  it("sound defaults to on, so an unset toggle is billed with audio", () => {
    expect(usd("text-to-video", "fal-ai/veo3.1/fast", "per_second", 0.1, { duration: "8s" })).toBeCloseTo(1.2);
  });
  it("ElevenLabs music: 30 s is billed as a full minute, as fal's page says", () => {
    expect(usd("ai-music-generator", "fal-ai/elevenlabs/music", "per_minute", 0.6, { length: 30 as unknown as string })).toBeCloseTo(0.6);
  });
  it("ElevenLabs music: 61 s is billed as two minutes", () => {
    expect(usd("ai-music-generator", "fal-ai/elevenlabs/music", "per_minute", 0.6, { length: 61 as unknown as string })).toBeCloseTo(1.2);
  });
});

describe("music models waiting for their first run: prices from fal's model pages", () => {
  const none: Measured = { mediaSeconds: {}, mediaKinds: {} };
  const untested = (slug: string) => {
    const found = UNTESTED_TOOL_MODELS.find((u) => u.model.slug === slug);
    if (!found) throw new Error(`${slug} is not an untested model`);
    return found.model;
  };
  const usd = (slug: string, unit: Parameters<typeof estimateFalUsd>[0], price: number, values: Values) => estimateFalUsd(unit, price, untested(slug).estimate(values, none));

  it("ElevenLabs Music 2.5: 10 s is billed as a full minute", () => {
    expect(usd("elevenlabs/music/v2.5", "per_minute", 0.6, { length: 10 })).toBeCloseTo(0.6);
  });
  it("ElevenLabs Music 2.5: 10 minutes cost 10 x $0.60", () => {
    expect(usd("elevenlabs/music/v2.5", "per_minute", 0.6, { length: 600 })).toBeCloseTo(6);
  });
  it("Lyria 3.5: $0.10 per generation", () => {
    expect(usd("google/lyria-3.5", "per_generation", 0.1, {})).toBeCloseTo(0.1);
  });
  it("MiniMax Music 3: quotes the longest the track can be, 60 s x $0.002", () => {
    expect(usd("minimax/music-3", "per_second", 0.002, { length: 60 })).toBeCloseTo(0.12);
  });
  it("Mureka V9.5: $0.15 with lyrics, $0.50 from a prompt alone", () => {
    expect(usd("mureka/v9.5/generate/song", "per_usd", 1, { lyrics: "[verse]\nla la" })).toBeCloseTo(0.15);
    expect(usd("mureka/v9.5/generate/song", "per_usd", 1, { lyrics: "" })).toBeCloseTo(0.5);
  });
  it("Mureka V9.5: leaves out gender and duration on Any and Auto", () => {
    const input = untested("mureka/v9.5/generate/song").build({ prompt: "pop", lyrics: "", voice: "auto", length: "auto" }, none);
    expect(input).toEqual({ prompt: "pop", output_format: "mp3" });
  });
  it("Stable Audio 3: one price at any length", () => {
    expect(usd("fal-ai/stable-audio-3/medium/text-to-audio", "per_usd", 1, { length: 380 })).toBeCloseTo(0.0376);
  });
  it("Sonilo 1.1: $0.0025 per second", () => {
    expect(usd("sonilo/v1.1/text-to-music", "per_second", 0.0025, { length: 600 })).toBeCloseTo(1.5);
  });
});

describe("relight and camera angle: output sized to at most 1 MP", () => {
  const photo = (w: number, h: number): Measured => ({ mediaSeconds: {}, mediaKinds: { image: "image" }, mediaFrames: { image: frame(w, h) } });
  const usd = (toolId: string, slug: string, unit: Parameters<typeof estimateFalUsd>[0], price: number, m: Measured) =>
    estimateFalUsd(unit, price, getToolModel(FAL_TOOLS[toolId], slug).estimate({}, m));

  it("keeps the input's shape on a 16 px grid, under one million pixels", () => {
    const size = fitWithin(frame(4000, 3000));
    expect(size.width % 16).toBe(0);
    expect(size.height % 16).toBe(0);
    expect(size.width * size.height).toBeLessThanOrEqual(1_000_000);
    expect(size.width / size.height).toBeCloseTo(4 / 3, 1);
  });
  it("does not enlarge a small photo", () => {
    expect(fitWithin(frame(640, 480))).toEqual({ width: 640, height: 480 });
  });
  it("falls back to the largest square before the photo is measured", () => {
    expect(fitWithin(undefined)).toEqual({ width: 992, height: 992 });
    expect(billedMegapixels(fitWithin(undefined))).toBe(1);
  });
  it("Qwen Multiple Angles: one megapixel at $0.035", () => {
    expect(usd("change-photo-angle", "fal-ai/qwen-image-edit-2511-multiple-angles", "per_megapixel", 0.035, photo(4000, 3000))).toBeCloseTo(0.035);
  });
  it("FLUX.2 Multiple Angles: 1 MP input plus 1 MP output at $0.021", () => {
    expect(usd("change-photo-angle", "fal-ai/flux-2-lora-gallery/multiple-angles", "per_usd", 1, photo(4000, 3000))).toBeCloseTo(0.042);
  });
  it("sends the fitted size, so the billed size is the quoted one", () => {
    const model = getToolModel(FAL_TOOLS["change-photo-angle"], "fal-ai/qwen-image-edit-2511-multiple-angles");
    expect(model.build({ image: "https://x/a.png" }, photo(768, 1360))).toMatchObject({ image_size: { width: 736, height: 1328 } });
  });
});
