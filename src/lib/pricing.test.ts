import { describe, expect, it } from "vitest";
import { estimateCoins, estimateFalUsd, falUsdToCoins, providerUsdForCoins, userUsdFor } from "./pricing";

describe("falUsdToCoins", () => {
  it("charges 2.5x for the first $1 of fal cost and 2x above it", () => {
    expect(falUsdToCoins(0.07 * 5)).toBe(875); // $0.35 at 2.5x
    expect(falUsdToCoins(0.05 * 5)).toBe(625); // $0.25 at 2.5x
    expect(falUsdToCoins(0.06)).toBe(150); // one $0.06 image
    expect(falUsdToCoins(1)).toBe(2500);
    // $3.20: $1 at 2.5x plus $2.20 at 2x; float noise in 0.4 * 8 adds no coin.
    expect(falUsdToCoins(0.4 * 8)).toBe(6900);
  });

  it("stays between 2x and 2.5x and never charges less for a dearer run", () => {
    let last = 0;
    for (let cents = 1; cents <= 2000; cents++) {
      const usd = cents / 100;
      const ratio = userUsdFor(usd) / usd;
      expect(ratio).toBeGreaterThanOrEqual(2 - 1e-9);
      expect(ratio).toBeLessThanOrEqual(2.5 + 1e-9);
      expect(userUsdFor(usd)).toBeGreaterThan(last);
      last = userUsdFor(usd);
    }
  });

  it("returns 0 for non-positive inputs", () => {
    expect(falUsdToCoins(0)).toBe(0);
    expect(falUsdToCoins(-0.1)).toBe(0);
  });

  it("ceils sub-cent values to at least 1 coin", () => {
    expect(falUsdToCoins(0.0001)).toBe(1); // 0.0001 * 2.5 * 1000 = 0.25 → ceil 1
  });
});

describe("estimateFalUsd", () => {
  it("per_second uses durationSeconds", () => {
    expect(estimateFalUsd("per_second", 0.07, { durationSeconds: 5 })).toBeCloseTo(0.35, 5);
  });
  it("per_5_second_video buckets up", () => {
    expect(estimateFalUsd("per_5_second_video", 0.45, { durationSeconds: 5 })).toBeCloseTo(0.45, 5);
    expect(estimateFalUsd("per_5_second_video", 0.45, { durationSeconds: 6 })).toBeCloseTo(0.9, 5);
  });
  it("per_minute scales by seconds/60", () => {
    expect(estimateFalUsd("per_minute", 3, { durationSeconds: 30 })).toBeCloseTo(1.5, 5);
  });
  it("per_megapixel scales by megapixels and numImages", () => {
    expect(estimateFalUsd("per_megapixel", 0.04, { megapixels: 1, numImages: 4 })).toBeCloseTo(0.16, 5);
    expect(estimateFalUsd("per_megapixel", 0.04, { megapixels: 2, numImages: 1 })).toBeCloseTo(0.08, 5);
  });
  it("per_1k_chars scales by char count", () => {
    expect(estimateFalUsd("per_1k_chars", 0.1, { numChars: 200 })).toBeCloseTo(0.02, 5);
    expect(estimateFalUsd("per_1k_chars", 0.1, { numChars: 1500 })).toBeCloseTo(0.15, 5);
  });
});

describe("estimateCoins", () => {
  it("composes estimateFalUsd and falUsdToCoins", () => {
    expect(estimateCoins("per_second", 0.07, { durationSeconds: 5 })).toBe(875);
    expect(estimateCoins("per_image", 0.06, { numImages: 1 })).toBe(150);
    expect(estimateCoins("per_minute", 3, { durationSeconds: 60 })).toBe(6500);
  });
});

describe("falUsdToCoins rounding", () => {
  it("does not add a coin for floating-point noise", () => {
    expect((0.1 * 8 * 1.5 - 1) * 2 * 1000).toBeGreaterThan(400); // the noise this guards against
    expect(falUsdToCoins(0.1 * 8 * 1.5)).toBe(2900);
    expect(falUsdToCoins((0.1 * 60) / 60 * 1)).toBe(250);
  });
  it("still rounds a real fraction of a coin up", () => {
    expect(falUsdToCoins(0.0000004)).toBe(1);
    expect(falUsdToCoins(0.0398)).toBe(100); // 99.5 → 100
    expect(falUsdToCoins(0.03 * (3.7 / 60))).toBe(5); // 4.625 → 5
  });
  it("charges nothing for zero, negative or NaN", () => {
    expect(falUsdToCoins(0)).toBe(0);
    expect(falUsdToCoins(-1)).toBe(0);
    expect(falUsdToCoins(Number.NaN)).toBe(0);
  });

  it("providerUsdForCoins inverts falUsdToCoins without ever exceeding it", () => {
    for (const coins of [0, 1, 99, 500, 2500, 2501, 6900, 130_000]) {
      const usd = providerUsdForCoins(coins);
      expect(falUsdToCoins(usd)).toBeLessThanOrEqual(coins);
      expect(falUsdToCoins(usd + 0.00001)).toBeGreaterThanOrEqual(falUsdToCoins(usd));
    }
    expect(providerUsdForCoins(500)).toBe(0.2);
    expect(providerUsdForCoins(6900)).toBe(3.2);
  });
});
