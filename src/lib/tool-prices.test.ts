import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const rows: { slug: string; unit: string; unitPriceUsd: number }[] = [];
vi.mock("./db", () => ({
  prisma: { falModel: { findMany: async () => [...rows] } },
}));
const { falToolPrices, exampleCoins, clearPriceTable } = await import("./tool-prices");
const { FAL_TOOLS } = await import("./tools/fal-tools");
const { falUsdToCoins } = await import("./pricing");
const { DOCUMENTED_PRICES } = await import("../../scripts/lib/documented-prices");

/** Coins for a run that costs fal `usd`, through the real markup. */
const c = (usd: number) => falUsdToCoins(usd);

// Prices as fal documents them (2026-12-16). The tests check the fal cost of each quote; the markup is pricing.ts's.
const PRICES: Record<string, [string, number]> = {
  "kling/v4/text-to-video": ["per_usd", 1],
  "bytedance/seedance-2.5/flash/text-to-video": ["per_usd", 1],
  "minimax/h3/text-to-video": ["per_usd", 1],
  "xai/grok-imagine-video/v1.5/image-to-video": ["per_usd", 1],
  "blackforestlabs/flux-3.1/text-to-image": ["per_usd", 1],
  "bytedance/seedream/v5.5/edit": ["per_usd", 1],
  "bria/rmbg-3": ["per_usd", 1],
  "fal-ai/veo3.1/fast": ["per_second", 0.1],
  "fal-ai/veo3.1/fast/image-to-video": ["per_second", 0.1],
  "fal-ai/nano-banana": ["per_image", 0.0398],
  "fal-ai/nano-banana/edit": ["per_image", 0.0398],
  "fal-ai/elevenlabs/tts/multilingual-v2": ["per_1k_chars", 0.1],
  "fal-ai/elevenlabs/music": ["per_minute", 0.6],
  "elevenlabs/sound-effects/v3": ["per_second", 0.002],
  "fal-ai/sync-lipsync/v2": ["per_minute", 3],
  "fal-ai/kling-video/ai-avatar/v2/standard": ["per_second", 0.0562],
  "topaz/upscale/video/precision": ["per_second", 0.12],
  "topaz/upscale/image/precision": ["per_image", 0.08],
  "fal-ai/bria/background/remove": ["per_generation", 0.018],
  "fal-ai/elevenlabs/audio-isolation": ["per_minute", 0.1],
  "fal-ai/elevenlabs/speech-to-text": ["per_minute", 0.03],
  "bria/fibo-edit/relight": ["per_image", 0.04],
  "fal-ai/qwen-image-edit-2511-multiple-angles": ["per_megapixel", 0.035],
};

beforeEach(() => {
  rows.length = 0;
  clearPriceTable();
  for (const [slug, [unit, unitPriceUsd]] of Object.entries(PRICES)) rows.push({ slug, unit, unitPriceUsd });
  // Every other documented row, as the seed script writes it.
  for (const [slug, d] of Object.entries(DOCUMENTED_PRICES)) if (!PRICES[slug]) rows.push({ slug, unit: d.unit, unitPriceUsd: d.unitPriceUsd });
});

const priceOf = async (toolId: string, slug: string) => (await falToolPrices(toolId)).find((p) => p.slug === slug);

describe("tool page prices", () => {
  it("quotes Kling 4.0 at its default 1080p, without claiming sound: 5 s x $0.235", async () => {
    expect(await priceOf("text-to-video", "kling/v4/text-to-video")).toMatchObject({ coins: c(5 * 0.235), basis: "for a 5 s 1080p clip" });
  });
  it("quotes Seedance 2.5 Flash at 720p with sound: 5 s x $0.3024", async () => {
    expect(await priceOf("text-to-video", "bytedance/seedance-2.5/flash/text-to-video")).toMatchObject({ coins: c(5 * 0.3024), basis: "for a 5 s 720p clip with sound" });
  });
  it("quotes MiniMax H3 at its default 2K: 5 s x $0.13", async () => {
    expect(await priceOf("text-to-video", "minimax/h3/text-to-video")).toMatchObject({ coins: c(5 * 0.13), basis: "for a 5 s 2K clip" });
  });
  it("adds Grok's $0.01 input-image fee: (6 s x $0.14 + $0.01)", async () => {
    expect(await priceOf("image-to-video", "xai/grok-imagine-video/v1.5/image-to-video")).toMatchObject({ coins: c(6 * 0.14 + 0.01), basis: "for a 6 s 720p clip with sound" });
  });
  it("quotes FLUX 3.1 at 1K and Seedream edit with one input image", async () => {
    expect(await priceOf("ai-image-generator", "blackforestlabs/flux-3.1/text-to-image")).toMatchObject({ coins: c(0.03), basis: "per image" });
    expect(await priceOf("ai-image-editor", "bytedance/seedream/v5.5/edit")).toMatchObject({ coins: c(0.03 + 0.012), basis: "per image" });
  });
  it("quotes Bria RMBG 3.0 at $0.018", async () => {
    expect(await priceOf("background-remover", "bria/rmbg-3")).toMatchObject({ coins: c(0.018) });
  });
  it("quotes Veo at its own default length, with sound: 8 s x $0.15", async () => {
    expect(await priceOf("text-to-video", "fal-ai/veo3.1/fast")).toMatchObject({ coins: c(8 * 0.15), basis: "for a 8 s clip with sound" });
  });
  it("quotes one image", async () => {
    expect(await priceOf("ai-image-generator", "fal-ai/nano-banana")).toMatchObject({ coins: c(0.0398), basis: "per image" });
  });
  it("quotes voiceover per 1,000 characters", async () => {
    expect(await priceOf("text-to-speech", "fal-ai/elevenlabs/tts/multilingual-v2")).toMatchObject({ coins: c(0.1) });
  });
  it("quotes lip sync per minute of video", async () => {
    expect(await priceOf("lip-sync", "fal-ai/sync-lipsync/v2")).toMatchObject({ coins: c(3) });
  });
  it("quotes the talking avatar per minute", async () => {
    expect(await priceOf("talking-avatar", "fal-ai/kling-video/ai-avatar/v2/standard")).toMatchObject({ coins: c(60 * 0.0562) });
  });
  it("quotes the video upscaler at the 1080p, 30 fps rate", async () => {
    expect(await priceOf("video-upscaler", "topaz/upscale/video/precision")).toMatchObject({ coins: c(60 * 0.12) });
  });
  it("quotes relight and camera angle per photo, at one billed megapixel", async () => {
    expect(await priceOf("relight-photo", "bria/fibo-edit/relight")).toMatchObject({ coins: c(0.04), basis: "per photo" });
    expect(await priceOf("change-photo-angle", "fal-ai/qwen-image-edit-2511-multiple-angles")).toMatchObject({ coins: c(0.035), basis: "per photo" });
    expect(await priceOf("change-photo-angle", "fal-ai/flux-2-lora-gallery/multiple-angles")).toMatchObject({ coins: c(0.042), basis: "per photo" });
  });
  it("quotes music per minute", async () => {
    expect(await priceOf("ai-music-generator", "fal-ai/elevenlabs/music")).toMatchObject({ coins: c(0.6), basis: "per minute of music" });
  });
  it("quotes clean audio and transcription per minute", async () => {
    expect(await priceOf("clean-audio", "fal-ai/elevenlabs/audio-isolation")).toMatchObject({ coins: c(0.1) });
    expect(await priceOf("transcribe", "fal-ai/elevenlabs/speech-to-text")).toMatchObject({ coins: c(0.03) });
  });
  it("quotes Kling 4.5 frames-to-video at its default 5 s 1080p: 5 s x $0.197", async () => {
    expect(await priceOf("frames-to-video", "kling/v4.5-preview/image-to-video")).toMatchObject({ coins: c(5 * 0.197), basis: "for a 5 s 1080p clip" });
  });
  it("quotes Veo 3.1 on its legacy $0.40/s row at 8 s 720p with sound", async () => {
    expect(await priceOf("text-to-video", "fal-ai/veo3.1")).toMatchObject({ coins: c(8 * 0.4), basis: "for a 8 s 720p clip with sound" });
  });
  it("quotes fixed-length clips without a length: Veo reference is always 8 s, Hailuo is per clip", async () => {
    expect(await priceOf("reference-to-video", "fal-ai/veo3.1/reference-to-video")).toMatchObject({ coins: c(8 * 0.4), basis: "for a 720p clip with sound" });
    expect(await priceOf("image-to-video", "fal-ai/minimax/hailuo-2.3/pro/image-to-video")).toMatchObject({ coins: c(0.49), basis: "for a clip" });
  });
  it("quotes Grok reference-to-video with one reference image: 6 s x $0.08 + $0.01", async () => {
    expect(await priceOf("reference-to-video", "xai/grok-imagine-video/v1.5/reference-to-video")).toMatchObject({ coins: c(6 * 0.08 + 0.01), basis: "for a 6 s 480p clip with sound" });
  });
  it("quotes every model of the video and image tools", async () => {
    for (const id of ["text-to-video", "image-to-video", "frames-to-video", "reference-to-video", "ai-image-generator", "ai-image-editor"]) {
      const priced = new Set((await falToolPrices(id)).map((p) => p.slug));
      for (const m of FAL_TOOLS[id].models) expect(priced.has(m.slug), `${id} ${m.slug}`).toBe(true);
    }
  });
  it("shows no price for a tool whose billing is not verified", async () => {
    expect(await falToolPrices("video-background-remover")).toEqual([]);
  });
  it("quotes every model of every other tool", async () => {
    for (const tool of Object.values(FAL_TOOLS)) {
      if (tool.id === "video-background-remover") continue;
      const prices = await falToolPrices(tool.id);
      const priced = new Set(prices.map((p) => p.slug));
      for (const m of tool.models) if (PRICES[m.slug]) expect(priced.has(m.slug), `${tool.id} ${m.slug}`).toBe(true);
      for (const p of prices) expect(p.coins, `${tool.id} ${p.slug}`).toBeGreaterThan(0);
    }
  });
  it("leaves out models without a price row", async () => {
    rows.length = 0;
    clearPriceTable();
    expect(await falToolPrices("text-to-video")).toEqual([]);
  });
});

describe("pricing page examples", () => {
  it("prices 10 minutes of transcription", async () => {
    expect(await exampleCoins("transcribe", "fal-ai/elevenlabs/speech-to-text", {}, { mediaSeconds: { source: 600 }, mediaKinds: { source: "audio" } })).toBe(c(10 * 0.03));
  });
});

describe("video-in tool quotes", () => {
  it("quotes an edit on a 5 s clip: Kling 4.0 at 1080p bills 10 x $0.141", async () => {
    expect(await priceOf("ai-video-edit", "kling/v4/video-to-video/edit")).toMatchObject({ coins: c(10 * 0.141), basis: "for a 5 s clip" });
  });
  it("quotes an extension by the seconds added: FLUX 3 adds 5 s at 720p for 5 x $0.41", async () => {
    expect(await priceOf("extend-video", "blackforestlabs/flux-3/extend-video")).toMatchObject({ coins: c(5 * 0.41), basis: "to add 5 s to a 5 s clip" });
  });
  it("quotes translation per minute: VEED Dubbing is 60 x $0.11", async () => {
    expect(await priceOf("video-dubbing", "veed/dubbing")).toMatchObject({ coins: c(60 * 0.11), basis: "per minute of video" });
  });
});
