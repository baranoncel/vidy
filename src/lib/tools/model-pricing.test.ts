import { describe, expect, it } from "vitest";
import { estimateFalUsd, type FalUnit } from "../pricing";
import { DOCUMENTED_PRICES } from "../../../scripts/lib/documented-prices";
import { FAL_TOOLS, getToolModel, type Measured, type Values } from "./fal-tools";
import { IDEOGRAM_SIZES, KREA3_SIZES, QWEN3_SIZES, SEEDREAM5_PRO_SIZES, type SizeTable } from "./models/image-shared";

const none: Measured = { mediaSeconds: {}, mediaKinds: {} };

/** fal's dollar cost for a run, through the model's estimate and its documented price row. */
function usd(toolId: string, slug: string, values: Values, measured: Measured = none): number {
  const model = getToolModel(FAL_TOOLS[toolId], slug);
  expect(model.slug, `${toolId} offers ${slug}`).toBe(slug);
  const row = DOCUMENTED_PRICES[slug];
  expect(row, `documented price for ${slug}`).toBeDefined();
  return estimateFalUsd(row.unit as FalUnit, row.unitPriceUsd, model.estimate(values, measured));
}

const imgs = (k: number) => Array.from({ length: k }, (_, i) => `https://x/${i}.png`);

describe("video prices match fal's documented examples", () => {
  it("Kling 4.5: a 5 s 1080p video costs $0.985 and a 5 s 480p draft $0.245", () => {
    expect(usd("text-to-video", "kling/v4.5-preview/text-to-video", { duration: "5", resolution: "1080p" })).toBeCloseTo(0.985, 10);
    expect(usd("image-to-video", "kling/v4.5-preview/image-to-video", { duration: "5", resolution: "480p" })).toBeCloseTo(0.245, 10);
  });
  it("Kling 4.0 frames-to-video bills like image to video: 10 s at 4K is 10 x $0.549", () => {
    expect(usd("frames-to-video", "kling/v4/image-to-video", { duration: "10", resolution: "4k" })).toBeCloseTo(5.49, 10);
  });
  it("Kling 4.0 reference-to-video without video references: 5 s at 720p is 5 x $0.157", () => {
    expect(usd("reference-to-video", "kling/v4/reference-to-video", { duration: "5", resolution: "720p", images: imgs(3) })).toBeCloseTo(0.785, 10);
  });
  it("Kling 4.0 Flash: 20 s at 720p is 20 x $0.094", () => {
    expect(usd("text-to-video", "kling/v4/flash/text-to-video", { duration: "20" })).toBeCloseTo(1.88, 10);
  });
  it("Veo 3.1: 8 s at 1080p with audio costs $3.20, on its legacy $0.40/s row", () => {
    expect(usd("text-to-video", "fal-ai/veo3.1", { duration: "8s", resolution: "1080p", audio: true })).toBeCloseTo(3.2, 10);
    expect(usd("image-to-video", "fal-ai/veo3.1/image-to-video", { duration: "4s", resolution: "720p", audio: false })).toBeCloseTo(0.8, 10);
    expect(usd("text-to-video", "fal-ai/veo3.1", { duration: "6s", resolution: "4k", audio: true })).toBeCloseTo(3.6, 10);
  });
  it("Veo 3.1 first and last frame: 4K without audio is $0.40/s", () => {
    expect(usd("frames-to-video", "fal-ai/veo3.1/first-last-frame-to-video", { duration: "8s", resolution: "4k", audio: false })).toBeCloseTo(3.2, 10);
  });
  it("Veo 3.1 reference-to-video is always 8 s: $3.20 at 1080p with audio", () => {
    expect(usd("reference-to-video", "fal-ai/veo3.1/reference-to-video", { resolution: "1080p", audio: true, images: imgs(2) })).toBeCloseTo(3.2, 10);
  });
  it("Veo 3.1 Fast frames at 4K with audio is $0.35/s; Fast reference at 720p with audio is 8 x $0.15", () => {
    expect(usd("frames-to-video", "fal-ai/veo3.1/fast/first-last-frame-to-video", { duration: "4s", resolution: "4k", audio: true })).toBeCloseTo(1.4, 10);
    expect(usd("reference-to-video", "fal-ai/veo3.1/fast/reference-to-video", { resolution: "720p", audio: true })).toBeCloseTo(1.2, 10);
  });
  it("Veo 3.1 Lite: a 4 s 720p video with audio costs $0.20; 1080p silent is $0.05/s", () => {
    expect(usd("text-to-video", "fal-ai/veo3.1/lite", { duration: "4s", resolution: "720p", audio: true })).toBeCloseTo(0.2, 10);
    expect(usd("frames-to-video", "fal-ai/veo3.1/lite/first-last-frame-to-video", { duration: "8s", resolution: "1080p", audio: false })).toBeCloseTo(0.4, 10);
  });
  it("MiniMax H3-Max: a 5 s 768p video ($0.40) is charged with the 0.7 s overrun bound", () => {
    expect(usd("text-to-video", "minimax/h3-max/text-to-video", { duration: "5", resolution: "768P" })).toBeCloseTo(5.7 * 0.08, 10);
    expect(usd("image-to-video", "minimax/h3-max-turbo/image-to-video", { duration: "5", resolution: "768P" })).toBeCloseTo(5.7 * 0.04, 10);
  });
  it("MiniMax H3 reference-to-video: 5 reference images are free, the 6th and 7th cost $0.08 each", () => {
    expect(usd("reference-to-video", "minimax/h3/reference-to-video", { duration: "5", resolution: "768P", images: imgs(5) })).toBeCloseTo(0.3, 10);
    expect(usd("reference-to-video", "minimax/h3/reference-to-video", { duration: "5", resolution: "768P", images: imgs(7) })).toBeCloseTo(0.46, 10);
  });
  it("Seedance 2.5: 5 s at 1080p is 5 x $1.164 in every method", () => {
    expect(usd("text-to-video", "bytedance/seedance-2.5/us/text-to-video", { duration: "5", resolution: "1080p" })).toBeCloseTo(5.82, 10);
    expect(usd("reference-to-video", "bytedance/seedance-2.5/reference-to-video", { duration: "5", resolution: "1080p", images: imgs(4) })).toBeCloseTo(5.82, 10);
    expect(usd("frames-to-video", "bytedance/seedance-2.5/flash/image-to-video", { duration: "10", resolution: "480p" })).toBeCloseTo(1.345, 10);
  });
  it("Wan 3.0: a 5 s 720p video costs $0.50", () => {
    expect(usd("text-to-video", "alibaba/wan-3.0/text-to-video", { duration: "5", resolution: "720p" })).toBeCloseTo(0.5, 10);
    expect(usd("reference-to-video", "alibaba/wan-3.0/reference-to-video", { duration: "5", resolution: "720p", images: imgs(2) })).toBeCloseTo(0.5, 10);
  });
  it("Happy Wan at list price: a 5 s video costs $0.25, $0.50 or $1.00 at 480p, 720p, 1080p", () => {
    expect(usd("text-to-video", "alibaba/happy-wan/text-to-video", { duration: "5", resolution: "480p" })).toBeCloseTo(0.25, 10);
    expect(usd("image-to-video", "alibaba/happy-wan/image-to-video", { duration: "5", resolution: "720p" })).toBeCloseTo(0.5, 10);
    expect(usd("frames-to-video", "alibaba/happy-wan/image-to-video", { duration: "5", resolution: "1080p" })).toBeCloseTo(1, 10);
  });
  it("PixVerse V7: a 5 s video costs $0.3552 at 720p and $0.7104 at 1080p, audio included", () => {
    expect(usd("text-to-video", "pixverse/v7/text-to-video", { duration: "5", resolution: "720p", audio: true })).toBeCloseTo(0.3552, 10);
    expect(usd("reference-to-video", "pixverse/v7/reference-to-video", { duration: "5", resolution: "1080p", images: imgs(3) })).toBeCloseTo(0.7104, 10);
  });
  it("LTX-2.5: Fast 10 s at 1080p costs $1.30; Pro 6 s at 720p is 6 x $0.12", () => {
    expect(usd("text-to-video", "lightricks/ltx-2.5/text-to-video/fast", { duration: "10", resolution: "1080p" })).toBeCloseTo(1.3, 10);
    expect(usd("frames-to-video", "lightricks/ltx-2.5/image-to-video/pro", { duration: "6", resolution: "720p" })).toBeCloseTo(0.72, 10);
  });
  it("Grok Imagine 1.5 Lite: per second plus $0.01 per input image", () => {
    expect(usd("text-to-video", "xai/grok-imagine-video/v1.5/lite/text-to-video", { duration: "6", resolution: "1080p" })).toBeCloseTo(0.84, 10);
    expect(usd("image-to-video", "xai/grok-imagine-video/v1.5/lite/image-to-video", { duration: "6", resolution: "480p" })).toBeCloseTo(0.13, 10);
  });
  it("Grok Imagine 1.5 frames-to-video charges two image fees; Lite rejects an end frame, so it is not offered", () => {
    expect(usd("frames-to-video", "xai/grok-imagine-video/v1.5/image-to-video", { duration: "6", resolution: "720p" })).toBeCloseTo(0.86, 10);
    expect(FAL_TOOLS["frames-to-video"].models.map((m) => m.slug)).not.toContain("xai/grok-imagine-video/v1.5/lite/image-to-video");
  });
  it("Grok Imagine 1.5 reference-to-video: $0.08/s at 480p plus $0.01 per reference image", () => {
    expect(usd("reference-to-video", "xai/grok-imagine-video/v1.5/reference-to-video", { duration: "10", resolution: "480p", images: imgs(3) })).toBeCloseTo(0.83, 10);
  });
  it("Gemini Omni Flash: 10 s at 720p is about $0.82 plus a bounded input-token charge", () => {
    const text = "A street musician plays violin under a bridge";
    const t2v = usd("text-to-video", "google/gemini-omni-flash/v1.2/text-to-video", { duration: "10", resolution: "720p", prompt: text });
    expect(t2v).toBeCloseTo(0.819 + (1000 + text.length) * 1.5e-6, 10);
    const frame = { width: 1536, height: 1536, fps: null };
    const measured: Measured = { ...none, mediaFrames: { image: frame, end: frame } };
    const frames = usd("frames-to-video", "google/gemini-omni-flash/v1.2/image-to-video", { duration: "10", resolution: "720p", prompt: text }, measured);
    expect(frames).toBeCloseTo(0.819 + (1000 + text.length + 2 * 2240) * 1.5e-6, 10);
  });
  it("Gemini Omni Flash bills large images per 768 px tile", () => {
    const measured: Measured = { ...none, mediaFrames: { image: { width: 4000, height: 3000, fps: null } } };
    const price = usd("image-to-video", "google/gemini-omni-flash/v1.2/image-to-video", { duration: "3", resolution: "360p", prompt: "" }, measured);
    expect(price).toBeCloseTo(3 * 0.0273 + (1000 + 6 * 4 * 258) * 1.5e-6, 10);
  });
  it("Vidu Q4: a 5 s 720p video costs $0.475", () => {
    expect(usd("image-to-video", "fal-ai/vidu/q4/image-to-video", { duration: "5", resolution: "720p" })).toBeCloseTo(0.475, 10);
    expect(usd("reference-to-video", "fal-ai/vidu/q4/reference-to-video", { duration: "5", resolution: "720p", audio: true })).toBeCloseTo(0.475, 10);
  });
  it("Luma Ray 3.2: text to video 10 s at 1080p costs $4.00; image to video 5 s at 540p costs $0.15", () => {
    expect(usd("text-to-video", "luma/agent/ray/v3.2/text-to-video", { duration: "10s", resolution: "1080p" })).toBeCloseTo(4, 10);
    expect(usd("image-to-video", "luma/agent/ray/v3.2/image-to-video", { resolution: "540p" })).toBeCloseTo(0.15, 10);
  });
  it("Hailuo 2.3 Pro: $0.49 per video", () => {
    expect(usd("text-to-video", "fal-ai/minimax/hailuo-2.3/pro/text-to-video", {})).toBeCloseTo(0.49, 10);
  });
  it("FLUX 3.1 Video at list price: image to video 5 s at 720p costs $0.60, reference $0.65", () => {
    expect(usd("image-to-video", "blackforestlabs/flux-3.1/image-to-video", { duration: "5", resolution: "720p" })).toBeCloseTo(0.6, 10);
    expect(usd("reference-to-video", "blackforestlabs/flux-3.1/reference-to-video", { duration: "5", resolution: "720p", images: imgs(2) })).toBeCloseTo(0.65, 10);
  });
});

describe("image prices match fal's documented examples", () => {
  it("Ideogram 4.6: two medium 2K images cost $0.12; edit high above 2K costs $0.60", () => {
    expect(usd("ai-image-generator", "ideogram/v4.6", { quality: "medium", size: "2k", count: 2 })).toBeCloseTo(0.12, 10);
    expect(usd("ai-image-editor", "ideogram/v4.6/edit", { quality: "high", size: "4k" })).toBeCloseTo(0.6, 10);
  });
  it("Nano Banana Pro: $0.15 per image, double at 4K", () => {
    expect(usd("ai-image-generator", "fal-ai/nano-banana-pro", { resolution: "2K", count: 3 })).toBeCloseTo(0.45, 10);
    expect(usd("ai-image-editor", "fal-ai/nano-banana-pro/edit", { resolution: "4K" })).toBeCloseTo(0.3, 10);
  });
  it("Kling Image 4: 4 images at 2K cost $0.252; an edit with 1 reference at 2K costs $0.066", () => {
    expect(usd("ai-image-generator", "kling/v4/text-to-image", { resolution: "2K", count: 4 })).toBeCloseTo(0.252, 10);
    expect(usd("ai-image-editor", "kling/v4/image-to-image", { resolution: "2K", images: imgs(1) })).toBeCloseTo(0.066, 10);
  });
  it("Seedream 5 Pro: 2 images at 1536 x 1536 cost $0.135; edit adds $0.0045 per extra input image", () => {
    expect(usd("ai-image-generator", "bytedance/seedream/v5/pro/text-to-image", { quality: "standard", count: 2 })).toBeCloseTo(0.135, 10);
    expect(usd("ai-image-editor", "bytedance/seedream/v5/pro/edit", { quality: "high", images: imgs(3) })).toBeCloseTo(0.135 + 2 * 0.0045, 10);
  });
  it("Krea 3: $0.03 at 1K; edit above 1K with 2 references costs $0.06 + 2 x $0.07", () => {
    expect(usd("ai-image-generator", "krea/v3/text-to-image", { size: "1k" })).toBeCloseTo(0.03, 10);
    expect(usd("ai-image-editor", "krea/v3/edit", { size: "2k", images: imgs(2) })).toBeCloseTo(0.2, 10);
  });
  it("Qwen Image 3: 2 images at 2K cost 2 x $0.075", () => {
    expect(usd("ai-image-generator", "alibaba/qwen-image-3/text-to-image", { size: "2k", count: 2 })).toBeCloseTo(0.15, 10);
  });
  it("Recraft 4.1 and Pro: flat $0.035 and $0.21", () => {
    expect(usd("ai-image-generator", "fal-ai/recraft/v4.1/text-to-image", { aspect: "16:9" })).toBeCloseTo(0.035, 10);
    expect(usd("ai-image-generator", "fal-ai/recraft/v4.1/pro/text-to-image", { aspect: "1:1" })).toBeCloseTo(0.21, 10);
  });
  it("FLUX 3.1 Fast: $0.11 at 4K", () => {
    expect(usd("ai-image-editor", "blackforestlabs/flux-3.1/fast/edit-image", { resolution: "4k", images: imgs(5) })).toBeCloseTo(0.11, 10);
  });
});

describe("fixed output sizes sit inside the price tier they are charged at", () => {
  const all = (t: SizeTable) => Object.values(t);
  const px = (s: { width: number; height: number }) => s.width * s.height;

  it("Ideogram: 2K sizes are at most 4,194,304 px, 4K sizes above; all multiples of 32, at most 4096 a side", () => {
    for (const s of all(IDEOGRAM_SIZES["2k"])) expect(px(s)).toBeLessThanOrEqual(4_194_304);
    for (const s of all(IDEOGRAM_SIZES["4k"])) expect(px(s)).toBeGreaterThan(4_194_304);
    for (const s of [...all(IDEOGRAM_SIZES["2k"]), ...all(IDEOGRAM_SIZES["4k"])]) {
      expect(s.width % 32 + (s.height % 32)).toBe(0);
      expect(Math.max(s.width, s.height)).toBeLessThanOrEqual(4096);
    }
  });
  it("Seedream 5 Pro: standard sizes are at most 1536 x 1536, high at most 2048 x 2048, all at least 921,600 px", () => {
    for (const s of all(SEEDREAM5_PRO_SIZES.standard)) expect(px(s)).toBeLessThanOrEqual(1536 * 1536);
    for (const s of all(SEEDREAM5_PRO_SIZES.high)) expect(px(s)).toBeLessThanOrEqual(2048 * 2048);
    for (const s of [...all(SEEDREAM5_PRO_SIZES.standard), ...all(SEEDREAM5_PRO_SIZES.high)]) expect(px(s)).toBeGreaterThanOrEqual(921_600);
  });
  it("Qwen Image 3 and Krea 3: 1K sizes are at most 1024 x 1024, 2K sizes at most 2048 x 2048 (and Krea's 4,220,160 cap)", () => {
    for (const t of [QWEN3_SIZES, KREA3_SIZES]) {
      for (const s of all(t["1k"])) expect(px(s)).toBeLessThanOrEqual(1024 * 1024);
      for (const s of all(t["2k"])) expect(px(s)).toBeLessThanOrEqual(Math.min(2048 * 2048, 4_220_160));
      for (const s of [...all(t["1k"]), ...all(t["2k"])]) expect(px(s)).toBeGreaterThanOrEqual(512 * 512);
    }
    for (const s of [...all(KREA3_SIZES["1k"]), ...all(KREA3_SIZES["2k"])]) expect(s.width % 16 + (s.height % 16)).toBe(0);
  });
});

describe("input limits the schemas state outside their types", () => {
  it("Ideogram draft quality is limited to 2K", () => {
    const model = getToolModel(FAL_TOOLS["ai-image-generator"], "ideogram/v4.6");
    expect(model.check!({ quality: "very_low", size: "4k" }, none)).toHaveProperty("quality");
    expect(model.check!({ quality: "very_low", size: "2k" }, none)).toEqual({});
    expect(model.check!({ quality: "high", size: "4k" }, none)).toEqual({});
  });
  it("LTX-2.5 Fast runs up to 10 s at 1440p and 4K, and up to 20 s below", () => {
    const model = getToolModel(FAL_TOOLS["text-to-video"], "lightricks/ltx-2.5/text-to-video/fast");
    expect(model.check!({ duration: "12", resolution: "1440p" }, none)).toHaveProperty("duration");
    expect(model.check!({ duration: "10", resolution: "2160p" }, none)).toEqual({});
    expect(model.check!({ duration: "20", resolution: "1080p" }, none)).toEqual({});
  });
  it("PixVerse V7 names each reference image so the prompt can cite it", () => {
    const model = getToolModel(FAL_TOOLS["reference-to-video"], "pixverse/v7/reference-to-video");
    expect(model.build({ images: imgs(2), prompt: "x" }, none).image_references).toEqual([
      { image_url: "https://x/0.png", ref_name: "image1" },
      { image_url: "https://x/1.png", ref_name: "image2" },
    ]);
  });
  it("Ideogram edit sends the first image as the source and the rest as references", () => {
    const model = getToolModel(FAL_TOOLS["ai-image-editor"], "ideogram/v4.6/edit");
    expect(model.build({ images: imgs(3), prompt: "x" }, none)).toMatchObject({ image_url: "https://x/0.png", reference_image_urls: ["https://x/1.png", "https://x/2.png"] });
    expect(model.build({ images: imgs(1), prompt: "x" }, none)).not.toHaveProperty("reference_image_urls");
  });
});

describe("the video methods", () => {
  it("frames-to-video models all take a first and a last frame", () => {
    for (const m of FAL_TOOLS["frames-to-video"].models) {
      const media = m.fields.filter((f) => f.kind === "media").map((f) => f.name);
      expect(media, m.slug).toEqual(["image", "end"]);
    }
  });
  it("reference-to-video models all take reference images under one field", () => {
    for (const m of FAL_TOOLS["reference-to-video"].models) {
      const media = m.fields.filter((f) => f.kind === "media");
      expect(media.map((f) => f.name), m.slug).toEqual(["images"]);
      expect(media[0].kind === "media" && media[0].multiple, m.slug).toBeGreaterThan(1);
    }
  });
  it("no slug appears twice in one tool", () => {
    for (const tool of Object.values(FAL_TOOLS)) expect(new Set(tool.models.map((m) => m.slug)).size, tool.id).toBe(tool.models.length);
  });
});
