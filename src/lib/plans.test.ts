import { describe, expect, it } from "vitest";
import { LAUNCH_DISCOUNT_PERCENT, PLANS, PLAN_ORDER, canExportAt, exportHeightFor, getPlan, launchDiscountPercent, planForUser } from "./plans";

describe("plans", () => {
  it("falls back to free for unknown or missing plan ids", () => {
    expect(getPlan(undefined).id).toBe("free");
    expect(getPlan("pro_unlimited").id).toBe("free");
    expect(planForUser({ plan: null }).id).toBe("free");
  });

  it("maps the Stripe subscription skus the webhook writes to User.plan", () => {
    expect(planForUser({ plan: "sub_starter" }).id).toBe("starter");
    expect(planForUser({ plan: "sub_creator" }).id).toBe("creator");
    expect(planForUser({ plan: "sub_studio" }).id).toBe("studio");
  });

  it("only watermarks the free plan", () => {
    expect(PLANS.free.watermark).toBe(true);
    for (const id of PLAN_ORDER.filter((p) => p !== "free")) expect(PLANS[id].watermark).toBe(false);
  });

  it("raises limits monotonically from free to studio", () => {
    for (let i = 1; i < PLAN_ORDER.length; i++) {
      const lower = PLANS[PLAN_ORDER[i - 1]];
      const higher = PLANS[PLAN_ORDER[i]];
      expect(higher.maxExportHeight).toBeGreaterThanOrEqual(lower.maxExportHeight);
      expect(higher.monthlyCoins).toBeGreaterThan(lower.monthlyCoins);
      expect(higher.storageGb).toBeGreaterThan(lower.storageGb);
      expect(higher.maxExportMinutes).toBeGreaterThanOrEqual(lower.maxExportMinutes);
    }
  });

  it("gates export resolution by plan", () => {
    expect(canExportAt(PLANS.free, 720)).toBe(true);
    expect(canExportAt(PLANS.free, 1080)).toBe(false);
    expect(canExportAt(PLANS.starter, 1080)).toBe(true);
    expect(canExportAt(PLANS.starter, 2160)).toBe(false);
    expect(canExportAt(PLANS.creator, 2160)).toBe(true);
  });

  it("clamps a requested export height to what the plan allows", () => {
    expect(exportHeightFor(PLANS.free, 2160)).toBe(720);
    expect(exportHeightFor(PLANS.creator, 1080)).toBe(1080);
  });

  it("keeps coin allowances equal to the Stripe bundle seed", () => {
    expect(PLANS.starter.monthlyCoins).toBe(10_000);
    expect(PLANS.creator.monthlyCoins).toBe(35_000);
    expect(PLANS.studio.monthlyCoins).toBe(130_000);
    expect(PLANS.starter.priceUsdCents).toBe(900);
    expect(PLANS.creator.priceUsdCents).toBe(2_900);
    expect(PLANS.studio.priceUsdCents).toBe(9_900);
  });
});

describe("launch prices", () => {
  it("every paid plan is at least the advertised launch discount below its regular price", () => {
    for (const id of PLAN_ORDER) {
      const plan = PLANS[id];
      if (plan.priceUsdCents === 0) {
        expect(launchDiscountPercent(plan)).toBeNull();
        continue;
      }
      expect(launchDiscountPercent(plan), id).toBeGreaterThanOrEqual(LAUNCH_DISCOUNT_PERCENT);
    }
  });

  it("rounds the discount down, so it is never overstated", () => {
    expect(launchDiscountPercent(PLANS.starter)).toBe(40);
    expect(launchDiscountPercent(PLANS.creator)).toBe(40);
    expect(launchDiscountPercent(PLANS.studio)).toBe(40);
  });
});
