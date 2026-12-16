import "server-only";
import { prisma } from "./db";
import { log } from "./logger";
import { exampleCoins } from "./tool-prices";

export interface CoinExample {
  label: string;
  coins: number;
}

const EXAMPLES: { label: string; toolId: string; slug: string; values?: Record<string, string | number | boolean>; measured?: Parameters<typeof exampleCoins>[3] }[] = [
  { label: "One AI image (Nano Banana)", toolId: "ai-image-generator", slug: "fal-ai/nano-banana", values: { count: 1 } },
  { label: "5 seconds of AI video with sound (Kling 3 Pro)", toolId: "text-to-video", slug: "fal-ai/kling-video/v3/pro/text-to-video", values: { duration: "5", audio: true } },
  { label: "One minute of voiceover, about 900 characters (ElevenLabs)", toolId: "text-to-speech", slug: "fal-ai/elevenlabs/tts/multilingual-v2", values: { text: "x".repeat(900) } },
  { label: "Transcribing 10 minutes of speech (ElevenLabs Scribe)", toolId: "transcribe", slug: "fal-ai/elevenlabs/speech-to-text", measured: { mediaSeconds: { source: 600 }, mediaKinds: { source: "audio" } } },
  { label: "Removing the background from one image", toolId: "background-remover", slug: "fal-ai/bria/background/remove" },
];

/** Coin prices for common jobs, computed by each tool's own estimate from the live price table. */
export async function coinExamples(): Promise<CoinExample[]> {
  const results = await Promise.all(
    EXAMPLES.map(async (e) => {
      const coins = await exampleCoins(e.toolId, e.slug, e.values, e.measured).catch((err: unknown) => {
        log.error("coin example failed", { slug: e.slug, err: String(err) });
        return null;
      });
      return coins === null ? [] : [{ label: e.label, coins }];
    }),
  );
  return results.flat();
}

export async function topUpBundles() {
  return prisma.bundle
    .findMany({ where: { enabled: true, isSubscription: false }, orderBy: { sortIndex: "asc" }, select: { sku: true, coinAmount: true, priceUsdCents: true } })
    .catch((err: unknown) => {
      log.error("top-up bundle lookup failed", { err: String(err) });
      return [];
    });
}
