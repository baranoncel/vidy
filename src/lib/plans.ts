/**
 * Plan matrix: the single source of truth for what each subscription tier
 * unlocks. AI features are not gated by plan; they cost computational credits on every plan.
 * Plans include a monthly allowance of computational credits and top-ups. Of the editor limits
 * below, export resolution, watermark and length are enforced by the editor's
 * export (see plan-perks.ts); upload size is enforced by /api/uploads/presign
 * (capped at MAX_UPLOAD_BYTES); storage is not metered yet, so public pages
 * must not advertise it.
 *
 * `stripeSku` must match the Bundle.sku rows in prisma/seeds/bundles.ts: the
 * Stripe webhook writes that sku to User.plan when an invoice is paid.
 */

export type PlanId = "free" | "starter" | "creator" | "studio";

export interface Plan {
  id: PlanId;
  name: string;
  stripeSku: string | null;
  priceUsdCents: number;
  /**
   * The regular monthly price. Today's prices are launch prices at least
   * LAUNCH_DISCOUNT_PERCENT below it; the owner raises them later. Null for Free.
   */
  regularPriceUsdCents: number | null;
  monthlyCoins: number;
  /** Export height in pixels: 720, 1080 or 2160 (4K). */
  maxExportHeight: 720 | 1080 | 2160;
  watermark: boolean;
  storageGb: number;
  maxExportMinutes: number;
  maxUploadMb: number;
  brandKit: boolean;
  topUps: boolean;
  summary: string;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    stripeSku: null,
    priceUsdCents: 0,
    regularPriceUsdCents: null,
    monthlyCoins: 0,
    maxExportHeight: 720,
    watermark: true,
    storageGb: 2,
    maxExportMinutes: 10,
    maxUploadMb: 500,
    brandKit: false,
    topUps: false,
    summary: "500 computational credits when you sign up and confirm your email, to try every AI tool and model. No card needed.",
  },
  starter: {
    id: "starter",
    name: "Starter",
    stripeSku: "sub_starter",
    priceUsdCents: 900,
    regularPriceUsdCents: 1_500,
    monthlyCoins: 10_000,
    maxExportHeight: 1080,
    watermark: false,
    storageGb: 20,
    maxExportMinutes: 30,
    maxUploadMb: 2_000,
    brandKit: false,
    topUps: true,
    summary: "10,000 computational credits every month, about $10 of AI runs, plus top-ups when you need more.",
  },
  creator: {
    id: "creator",
    name: "Creator",
    stripeSku: "sub_creator",
    priceUsdCents: 2_900,
    regularPriceUsdCents: 4_900,
    monthlyCoins: 35_000,
    maxExportHeight: 2160,
    watermark: false,
    storageGb: 100,
    maxExportMinutes: 120,
    maxUploadMb: 5_000,
    brandKit: true,
    topUps: true,
    summary: "35,000 computational credits every month for regular video and image work, plus top-ups.",
  },
  studio: {
    id: "studio",
    name: "Studio",
    stripeSku: "sub_studio",
    priceUsdCents: 9_900,
    regularPriceUsdCents: 16_500,
    monthlyCoins: 130_000,
    maxExportHeight: 2160,
    watermark: false,
    storageGb: 500,
    maxExportMinutes: 240,
    maxUploadMb: 10_000,
    brandKit: true,
    topUps: true,
    summary: "130,000 computational credits every month for heavy video generation, plus top-ups.",
  },
};

/** Launch prices are at least this much below the regular prices. */
export const LAUNCH_DISCOUNT_PERCENT = 40;

/** How far below its regular price a plan is today, rounded down; null without a regular price. */
export function launchDiscountPercent(plan: Plan): number | null {
  if (!plan.regularPriceUsdCents || plan.regularPriceUsdCents <= plan.priceUsdCents) return null;
  return Math.floor(((plan.regularPriceUsdCents - plan.priceUsdCents) * 100) / plan.regularPriceUsdCents);
}

export const PLAN_ORDER: readonly PlanId[] = ["free", "starter", "creator", "studio"];

const SKU_TO_PLAN: Record<string, PlanId> = Object.fromEntries(
  PLAN_ORDER.flatMap((id) => {
    const sku = PLANS[id].stripeSku;
    return sku ? [[sku, id]] : [];
  }),
);

export function getPlan(id: string | null | undefined): Plan {
  if (id && id in PLANS) return PLANS[id as PlanId];
  if (id && id in SKU_TO_PLAN) return PLANS[SKU_TO_PLAN[id]];
  return PLANS.free;
}

/** User.plan holds "free" or the subscription sku the Stripe webhook wrote. */
export function planForUser(user: { plan: string | null | undefined }): Plan {
  return getPlan(user.plan);
}

export function canExportAt(plan: Plan, height: number): boolean {
  return height <= plan.maxExportHeight;
}

export function exportHeightFor(plan: Plan, requestedHeight: number): number {
  return Math.min(requestedHeight, plan.maxExportHeight);
}

export function formatPrice(cents: number): string {
  return cents === 0 ? "$0" : `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}
