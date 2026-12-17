import { estimateFalUsd, falUsdToCoins, type FalUnit } from "@/lib/pricing";
import type { RawModelPrice } from "@/lib/tool-prices";
import type { Measured, ToolModel, Values } from "@/lib/tools/fal-tools";

const NO_MEDIA: Measured = { mediaSeconds: {}, mediaKinds: {}, mediaFrames: {} };

/** The computational credits one run of `model` costs with these values, or null when it has no price. */
export function runCoins(prices: readonly RawModelPrice[], model: ToolModel, values: Values, measured: Measured = NO_MEDIA): number | null {
  const price = prices.find((p) => p.slug === model.slug);
  if (!price) return null;
  return falUsdToCoins(estimateFalUsd(price.unit as FalUnit, price.unitPriceUsd, model.estimate(values, measured)));
}

export const formatCoins = (coins: number) => coins.toLocaleString("en-US");
