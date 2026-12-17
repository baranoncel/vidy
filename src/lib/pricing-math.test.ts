import { describe, expect, it } from "vitest";
import { bestTopUpCentsPerCredit, jobsFor, planSavingsPercent, roundDownFriendly } from "./pricing-math";

const packs = [
  { coinAmount: 5_000, priceUsdCents: 500 },
  { coinAmount: 25_000, priceUsdCents: 2_500 },
  { coinAmount: 100_000, priceUsdCents: 10_000 },
];

describe("pricing math", () => {
  it("finds the best top-up rate", () => {
    expect(bestTopUpCentsPerCredit(packs)).toBeCloseTo(0.1);
    expect(bestTopUpCentsPerCredit([...packs, { coinAmount: 50_000, priceUsdCents: 4_000 }])).toBeCloseTo(0.08);
    expect(bestTopUpCentsPerCredit([])).toBeNull();
  });

  it("states plan savings rounded down", () => {
    const rate = bestTopUpCentsPerCredit(packs);
    expect(planSavingsPercent({ priceUsdCents: 900, monthlyCoins: 10_000 }, rate)).toBe(10);
    expect(planSavingsPercent({ priceUsdCents: 2_900, monthlyCoins: 35_000 }, rate)).toBe(17);
    expect(planSavingsPercent({ priceUsdCents: 9_900, monthlyCoins: 130_000 }, rate)).toBe(23);
  });

  it("claims no saving when a plan is not cheaper or is free", () => {
    expect(planSavingsPercent({ priceUsdCents: 1_000, monthlyCoins: 10_000 }, 0.1)).toBeNull();
    expect(planSavingsPercent({ priceUsdCents: 0, monthlyCoins: 0 }, 0.1)).toBeNull();
    expect(planSavingsPercent({ priceUsdCents: 900, monthlyCoins: 10_000 }, null)).toBeNull();
  });

  it("counts jobs rounded down", () => {
    expect(jobsFor(10_000, 98)).toBe(102);
    expect(jobsFor(500, 0)).toBeNull();
    expect(jobsFor(500, undefined)).toBeNull();
  });

  it("rounds friendly figures down only", () => {
    expect(roundDownFriendly(87)).toBe(87);
    expect(roundDownFriendly(1_234)).toBe(1_200);
    expect(roundDownFriendly(999)).toBe(990);
    expect(roundDownFriendly(13_265)).toBe(13_000);
  });
});
