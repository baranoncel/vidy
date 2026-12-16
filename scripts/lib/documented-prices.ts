import type { FalUnit } from "../../src/lib/pricing";

/**
 * Prices taken from fal's model pages where the pricing API's single number
 * can't express the rule (audio surcharges, opaque "units"). The matching
 * tool estimate in src/lib/tools/fal-tools.ts applies the rest of the rule.
 * The sync never overwrites these; re-check the pages when fal changes prices.
 * Checked 2026-12-16.
 */
export const DOCUMENTED_PRICES: Record<string, { unit: FalUnit; unitPriceUsd: number; rule: string }> = {
  "fal-ai/kling-video/v3/pro/text-to-video": { unit: "per_second", unitPriceUsd: 0.112, rule: "$0.112/s silent, $0.168/s with audio" },
  "fal-ai/kling-video/v3/pro/image-to-video": { unit: "per_second", unitPriceUsd: 0.112, rule: "$0.112/s silent, $0.168/s with audio" },
  "fal-ai/veo3.1/fast": { unit: "per_second", unitPriceUsd: 0.1, rule: "$0.10/s silent, $0.15/s with audio, 720p/1080p" },
  "fal-ai/veo3.1/fast/image-to-video": { unit: "per_second", unitPriceUsd: 0.1, rule: "$0.10/s silent, $0.15/s with audio, 720p/1080p" },
  "fal-ai/elevenlabs/music": { unit: "per_minute", unitPriceUsd: 0.6, rule: "$0.60 per started minute of output" },
  "topaz/upscale/image/precision": { unit: "per_image", unitPriceUsd: 0.08, rule: "$0.08 per started 24 MP of output" },
  "topaz/upscale/video/precision": { unit: "per_second", unitPriceUsd: 0.12, rule: "$1.20 per 10 s at 1080p/30 fps; 4K and 60 fps cost more" },
};
