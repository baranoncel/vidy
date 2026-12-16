import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const rows: { slug: string; unit: string; unitPriceUsd: number }[] = [];
vi.mock("./db", () => ({
  prisma: { falModel: { findMany: async ({ where }: { where: { slug: { in: string[] } } }) => rows.filter((r) => where.slug.in.includes(r.slug)) } },
}));
const { falToolPrices, exampleCoins } = await import("./tool-prices");
const { FAL_TOOLS } = await import("./tools/fal-tools");

// Prices as fal documents them (2026-12-16); coins are 3x fal's cost at $0.001 each.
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
};

beforeEach(() => {
  rows.length = 0;
  for (const [slug, [unit, unitPriceUsd]] of Object.entries(PRICES)) rows.push({ slug, unit, unitPriceUsd });
});

const priceOf = async (toolId: string, slug: string) => (await falToolPrices(toolId)).find((p) => p.slug === slug);

describe("tool page prices", () => {
  it("quotes Kling 4.0 at its default 1080p, without claiming sound: 5 s x $0.235 x 3", async () => {
    expect(await priceOf("text-to-video", "kling/v4/text-to-video")).toMatchObject({ coins: 3525, basis: "for a 5 s 1080p clip" });
  });
  it("quotes Seedance 2.5 Flash at 720p with sound: 5 s x $0.3024 x 3", async () => {
    expect(await priceOf("text-to-video", "bytedance/seedance-2.5/flash/text-to-video")).toMatchObject({ coins: 4536, basis: "for a 5 s 720p clip with sound" });
  });
  it("quotes MiniMax H3 at its default 2K: 5 s x $0.13 x 3", async () => {
    expect(await priceOf("text-to-video", "minimax/h3/text-to-video")).toMatchObject({ coins: 1950, basis: "for a 5 s 2K clip" });
  });
  it("adds Grok's $0.01 input-image fee: (6 s x $0.14 + $0.01) x 3", async () => {
    expect(await priceOf("image-to-video", "xai/grok-imagine-video/v1.5/image-to-video")).toMatchObject({ coins: 2550, basis: "for a 6 s 720p clip with sound" });
  });
  it("quotes FLUX 3.1 at 1K and Seedream edit with one input image", async () => {
    expect(await priceOf("ai-image-generator", "blackforestlabs/flux-3.1/text-to-image")).toMatchObject({ coins: 90, basis: "per image" });
    expect(await priceOf("ai-image-editor", "bytedance/seedream/v5.5/edit")).toMatchObject({ coins: 126, basis: "per image" });
  });
  it("quotes Bria RMBG 3.0 at $0.018 x 3", async () => {
    expect(await priceOf("background-remover", "bria/rmbg-3")).toMatchObject({ coins: 54 });
  });
  it("quotes Veo at its own default length, with sound: 8 s x $0.15 x 3", async () => {
    expect(await priceOf("text-to-video", "fal-ai/veo3.1/fast")).toMatchObject({ coins: 3600, basis: "for a 8 s clip with sound" });
  });
  it("quotes one image", async () => {
    expect(await priceOf("ai-image-generator", "fal-ai/nano-banana")).toMatchObject({ coins: 120, basis: "per image" });
  });
  it("quotes voiceover per 1,000 characters", async () => {
    expect(await priceOf("text-to-speech", "fal-ai/elevenlabs/tts/multilingual-v2")).toMatchObject({ coins: 300 });
  });
  it("quotes lip sync per minute of video", async () => {
    expect(await priceOf("lip-sync", "fal-ai/sync-lipsync/v2")).toMatchObject({ coins: 9000 });
  });
  it("quotes the talking avatar per minute", async () => {
    expect(await priceOf("talking-avatar", "fal-ai/kling-video/ai-avatar/v2/standard")).toMatchObject({ coins: Math.ceil(60 * 0.0562 * 3000) });
  });
  it("quotes the video upscaler at the 1080p, 30 fps rate", async () => {
    expect(await priceOf("video-upscaler", "topaz/upscale/video/precision")).toMatchObject({ coins: 21600 });
  });
  it("quotes clean audio and transcription per minute", async () => {
    expect(await priceOf("clean-audio", "fal-ai/elevenlabs/audio-isolation")).toMatchObject({ coins: 300 });
    expect(await priceOf("transcribe", "fal-ai/elevenlabs/speech-to-text")).toMatchObject({ coins: 90 });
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
    expect(await falToolPrices("text-to-video")).toEqual([]);
  });
});

describe("pricing page examples", () => {
  it("prices 10 minutes of transcription", async () => {
    expect(await exampleCoins("transcribe", "fal-ai/elevenlabs/speech-to-text", {}, { mediaSeconds: { source: 600 }, mediaKinds: { source: "audio" } })).toBe(900);
  });
});
