import "server-only";
import { unstable_cache } from "next/cache";
import { coinExamples, topUpBundles, type CoinExample } from "./coin-examples";
import { exportPerks } from "./plan-perks";
import { PLAN_ORDER, PLANS, launchDiscountPercent, type Plan, type PlanId } from "./plans";
import { bestTopUpCentsPerCredit, jobsFor, planSavingsPercent, roundDownFriendly } from "./pricing-math";

export const SIGNUP_CREDITS = 500;
export const FEATURED_PLAN: PlanId = "creator";

export interface PlanMake {
  label: string;
  count: number;
}

/** One plan as the pricing page, the paywall and the banner show it. Every figure rounds down. */
export interface PlanOffer {
  id: PlanId;
  name: string;
  sku: string | null;
  priceUsdCents: number;
  /** The regular price the launch price is discounted from, or null for Free. */
  regularPriceUsdCents: number | null;
  /** Whole percent below the regular price, rounded down, or null. */
  discountPercent: number | null;
  monthlyCoins: number;
  /** Whole percent the plan's credits cost less than the best top-up, or null. */
  savingsPercent: number | null;
  /** What the month's credits would cost bought as top-ups, in cents (rounded down), or null. */
  topUpValueCents: number | null;
  /** What the credits buy, each on its own (not added together), at today's prices. */
  makes: PlanMake[];
  perks: string[];
  featured: boolean;
}

function makesFor(credits: number, examples: CoinExample[]): PlanMake[] {
  const price = (id: CoinExample["id"]) => examples.find((e) => e.id === id)?.coins;
  return [
    { label: "AI images", count: jobsFor(credits, price("image")) },
    { label: "5 s AI video clips (1080p)", count: jobsFor(credits, price("video")) },
    { label: "minutes of AI voiceover", count: jobsFor(credits, price("voiceover")) },
  ].flatMap((m) => (m.count ? [{ label: m.label, count: roundDownFriendly(m.count) }] : []));
}

function offerFor(plan: Plan, examples: CoinExample[], topUpRate: number | null): PlanOffer {
  const credits = plan.monthlyCoins || SIGNUP_CREDITS;
  const value = topUpRate && plan.monthlyCoins ? Math.floor(plan.monthlyCoins * topUpRate) : null;
  return {
    id: plan.id,
    name: plan.name,
    sku: plan.stripeSku,
    priceUsdCents: plan.priceUsdCents,
    regularPriceUsdCents: plan.regularPriceUsdCents,
    discountPercent: launchDiscountPercent(plan),
    monthlyCoins: plan.monthlyCoins,
    savingsPercent: planSavingsPercent(plan, topUpRate),
    topUpValueCents: value && value > plan.priceUsdCents ? value : null,
    makes: makesFor(credits, examples),
    perks: exportPerks(plan),
    featured: plan.id === FEATURED_PLAN,
  };
}

/** Every plan, free first, with figures computed from live model prices and the top-up packs. */
export async function planOffers(): Promise<PlanOffer[]> {
  const [examples, packs] = await Promise.all([coinExamples(), topUpBundles()]);
  const rate = bestTopUpCentsPerCredit(packs);
  return PLAN_ORDER.map((id) => offerFor(PLANS[id], examples, rate));
}

/** The same offers, cached for an hour: for layouts and banners rendered on every page. */
export const cachedPlanOffers = unstable_cache(planOffers, ["plan-offers-v2"], { revalidate: 3600 });
