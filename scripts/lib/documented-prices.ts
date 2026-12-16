import type { FalUnit } from "../../src/lib/pricing";

/**
 * Prices taken from fal's model pages where the pricing API's single number
 * can't express the rule (audio surcharges, opaque "units"). The matching
 * tool estimate in src/lib/tools/fal-tools.ts applies the rest of the rule.
 * The sync never overwrites these; re-check the pages when fal changes prices.
 * per_usd rows hold 1.0: the tool estimate computes fal's dollar cost itself
 * from the price table in src/lib/tools/models/*.ts.
 * Checked 2026-12-16.
 */
const usd = (rule: string) => ({ unit: "per_usd" as const, unitPriceUsd: 1, rule });

export const DOCUMENTED_PRICES: Record<string, { unit: FalUnit; unitPriceUsd: number; rule: string }> = {
  "kling/v4/text-to-video": usd("$0.157/s 720p, $0.235/s 1080p, $0.549/s 4K (SDR)"),
  "kling/v4/image-to-video": usd("$0.157/s 720p, $0.235/s 1080p, $0.549/s 4K (SDR)"),
  "bytedance/seedance-2.5/flash/text-to-video": usd("$0.1345/s 480p, $0.3024/s 720p"),
  "bytedance/seedance-2.5/image-to-video": usd("$0.2205/s 480p, $0.4730/s 720p, $1.164/s 1080p"),
  "minimax/h3/text-to-video": usd("$0.06/s 768p, $0.13/s 2K, $0.16/s 4K"),
  "minimax/h3/image-to-video": usd("$0.06/s 768p, $0.13/s 2K, $0.16/s 4K"),
  "xai/grok-imagine-video/v1.5/text-to-video": usd("$0.08/s 480p, $0.14/s 720p, $0.25/s 1080p"),
  "xai/grok-imagine-video/v1.5/image-to-video": usd("$0.08/s 480p, $0.14/s 720p, $0.25/s 1080p, plus $0.01 per input image"),
  "blackforestlabs/flux-3.1/text-to-video": usd("$0.12/s 720p, $0.22/s 1080p, $0.28/s 1440p, $0.41/s 4K (list price)"),
  "blackforestlabs/flux-3.1/text-to-image": usd("$0.03 1K, $0.06 2K, $0.28 4K per image"),
  "blackforestlabs/flux-3.1/edit-image": usd("$0.03 1K, $0.06 2K, $0.28 4K per image"),
  "bytedance/seedream/v5.5/text-to-image": usd("$0.03 up to 2.6 MP, $0.0525 up to 4.6 MP per image"),
  "bytedance/seedream/v5.5/edit": usd("$0.03 up to 2.6 MP, $0.0525 up to 4.6 MP per output, plus $0.012 per input image per output"),
  "bria/rmbg-3": usd("$0.018 per image"),
  "fal-ai/veo3.1/fast": { unit: "per_second", unitPriceUsd: 0.1, rule: "$0.10/s silent, $0.15/s with audio, 720p/1080p" },
  "fal-ai/veo3.1/fast/image-to-video": { unit: "per_second", unitPriceUsd: 0.1, rule: "$0.10/s silent, $0.15/s with audio, 720p/1080p" },
  "fal-ai/elevenlabs/music": { unit: "per_minute", unitPriceUsd: 0.6, rule: "$0.60 per started minute of output" },
  "topaz/upscale/image/precision": { unit: "per_image", unitPriceUsd: 0.08, rule: "$0.08 per started 24 MP of output" },
  "topaz/upscale/video/precision": { unit: "per_second", unitPriceUsd: 0.12, rule: "$1.20 per 10 s at 1080p/30 fps; 4K and 60 fps cost more" },
};
