/**
 * Numbers the pricing page shows, computed from the real plan prices, the
 * live model prices and the top-up packs. Every figure rounds in the buyer's
 * disfavor (savings and counts round down), so nothing is overstated.
 */

export interface TopUpPack {
  coinAmount: number;
  priceUsdCents: number;
}

/** The best price per credit a top-up offers, in cents, or null with no packs. */
export function bestTopUpCentsPerCredit(packs: readonly TopUpPack[]): number | null {
  const rates = packs.filter((p) => p.coinAmount > 0 && p.priceUsdCents > 0).map((p) => p.priceUsdCents / p.coinAmount);
  return rates.length ? Math.min(...rates) : null;
}

/** Whole percent a plan's credits cost less than the best top-up, or null when it is not cheaper. */
export function planSavingsPercent(plan: { priceUsdCents: number; monthlyCoins: number }, topUpCentsPerCredit: number | null): number | null {
  if (!topUpCentsPerCredit || plan.monthlyCoins <= 0 || plan.priceUsdCents <= 0) return null;
  const saving = 1 - plan.priceUsdCents / plan.monthlyCoins / topUpCentsPerCredit;
  const percent = Math.floor(saving * 100 + 1e-9);
  return percent >= 1 ? percent : null;
}

/** How many of one job a credit amount pays for, rounded down; null when the job's price is unknown. */
export function jobsFor(credits: number, jobCoins: number | undefined): number | null {
  if (!jobCoins || jobCoins <= 0 || credits <= 0) return null;
  return Math.floor(credits / jobCoins);
}

/** Rounds a large count down to a friendly figure (1,234 to 1,200), never up. */
export function roundDownFriendly(n: number): number {
  if (n < 100) return n;
  const step = n < 1_000 ? 10 : n < 10_000 ? 100 : 1_000;
  return Math.floor(n / step) * step;
}
