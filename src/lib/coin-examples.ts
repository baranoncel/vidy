import "server-only";
import { prisma } from "./db";
import { log } from "./logger";
import { exampleCoins } from "./tool-prices";

export type CoinExampleId = "image" | "video" | "voiceover" | "transcribe" | "cutout";

export interface CoinExample {
  id: CoinExampleId;
  label: string;
  coins: number;
}

const EXAMPLES: { id: CoinExampleId; label: string; toolId: string; slug: string; values?: Record<string, string | number | boolean>; measured?: Parameters<typeof exampleCoins>[3] }[] = [
  { id: "image", label: "One AI image (Nano Banana)", toolId: "ai-image-generator", slug: "fal-ai/nano-banana", values: { count: 1 } },
  { id: "video", label: "5 seconds of 1080p AI video (Kling 4.0)", toolId: "text-to-video", slug: "kling/v4/text-to-video", values: { duration: "5", resolution: "1080p" } },
  { id: "voiceover", label: "One minute of voiceover, about 900 characters (ElevenLabs)", toolId: "text-to-speech", slug: "fal-ai/elevenlabs/tts/multilingual-v2", values: { text: "x".repeat(900) } },
  { id: "transcribe", label: "Transcribing 10 minutes of speech (ElevenLabs Scribe)", toolId: "transcribe", slug: "fal-ai/elevenlabs/speech-to-text", measured: { mediaSeconds: { source: 600 }, mediaKinds: { source: "audio" } } },
  { id: "cutout", label: "Removing the background from one image", toolId: "background-remover", slug: "fal-ai/bria/background/remove" },
];

/** Coin prices for common jobs, computed by each tool's own estimate from the live price table. */
export async function coinExamples(): Promise<CoinExample[]> {
  const results = await Promise.all(
    EXAMPLES.map(async (e) => {
      const coins = await exampleCoins(e.toolId, e.slug, e.values, e.measured).catch((err: unknown) => {
        log.error("coin example failed", { slug: e.slug, err: String(err) });
        return null;
      });
      return coins === null ? [] : [{ id: e.id, label: e.label, coins }];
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
