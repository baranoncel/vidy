/**
 * Plan matrix: the single source of truth for what each subscription tier
 * unlocks. AI features are not gated by plan; they cost coins on every plan.
 * Plans gate editor limits (export resolution, watermark, storage, length)
 * and include a monthly coin allowance.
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
    monthlyCoins: 0,
    maxExportHeight: 720,
    watermark: true,
    storageGb: 2,
    maxExportMinutes: 10,
    maxUploadMb: 500,
    brandKit: false,
    topUps: false,
    summary: "Edit and export in 720p with a small watermark. 500 coins to try the AI tools.",
  },
  starter: {
    id: "starter",
    name: "Starter",
    stripeSku: "sub_starter",
    priceUsdCents: 900,
    monthlyCoins: 10_000,
    maxExportHeight: 1080,
    watermark: false,
    storageGb: 20,
    maxExportMinutes: 30,
    maxUploadMb: 2_000,
    brandKit: false,
    topUps: true,
    summary: "1080p exports without a watermark and 10,000 AI coins a month.",
  },
  creator: {
    id: "creator",
    name: "Creator",
    stripeSku: "sub_creator",
    priceUsdCents: 2_900,
    monthlyCoins: 35_000,
    maxExportHeight: 2160,
    watermark: false,
    storageGb: 100,
    maxExportMinutes: 120,
    maxUploadMb: 5_000,
    brandKit: true,
    topUps: true,
    summary: "4K exports, a brand kit and 35,000 AI coins a month.",
  },
  studio: {
    id: "studio",
    name: "Studio",
    stripeSku: "sub_studio",
    priceUsdCents: 9_900,
    monthlyCoins: 130_000,
    maxExportHeight: 2160,
    watermark: false,
    storageGb: 500,
    maxExportMinutes: 240,
    maxUploadMb: 10_000,
    brandKit: true,
    topUps: true,
    summary: "For heavy AI use: 130,000 coins a month, 500 GB storage and 4-hour exports.",
  },
};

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
