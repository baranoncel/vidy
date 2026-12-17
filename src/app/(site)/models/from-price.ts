import "server-only";
import type { ModelPage } from "@/content/models";
import { falToolRawPrices, type RawModelPrice } from "@/lib/tool-prices";
import { defaultRunCoins } from "@/site/composer/model-facts";

/** Current prices for every endpoint of the model's family. */
export async function familyPrices(m: ModelPage): Promise<RawModelPrice[]> {
  const tools = [...new Set(m.family.members.map((x) => x.toolId))];
  return (await Promise.all(tools.map((id) => falToolRawPrices(id)))).flat();
}

/**
 * The "From" price on a model page and in the /models table: the cheapest of
 * the family's endpoints at its default settings, in computational credits.
 * Null when none of them has a price.
 */
export function lowestRunCoins(m: ModelPage, prices: RawModelPrice[]): number | null {
  const coins = m.family.members.map((x) => defaultRunCoins(x.model, prices)).filter((c): c is number => c !== null);
  return coins.length ? Math.min(...coins) : null;
}
