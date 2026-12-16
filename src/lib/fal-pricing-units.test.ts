import { describe, expect, it } from "vitest";
import { mapFalPricingUnit } from "./fal-pricing-units";

describe("mapFalPricingUnit", () => {
  it("maps plain units", () => {
    expect(mapFalPricingUnit("seconds", 0.14)).toEqual({ unit: "per_second", unitPriceUsd: 0.14 });
    expect(mapFalPricingUnit("minutes", 0.03)).toEqual({ unit: "per_minute", unitPriceUsd: 0.03 });
    expect(mapFalPricingUnit("images", 0.0398)).toEqual({ unit: "per_image", unitPriceUsd: 0.0398 });
    expect(mapFalPricingUnit("generations", 0.018)).toEqual({ unit: "per_generation", unitPriceUsd: 0.018 });
  });

  it("divides counted units", () => {
    const steps = mapFalPricingUnit("10 steps", 0.024);
    expect(steps?.unit).toBe("per_step");
    expect(steps?.unitPriceUsd).toBeCloseTo(0.0024, 10);
  });

  it("normalises character units to per 1k", () => {
    expect(mapFalPricingUnit("1000 characters", 0.1)).toEqual({ unit: "per_1k_chars", unitPriceUsd: 0.1 });
    const perChar = mapFalPricingUnit("1 characters", 0.0001);
    expect(perChar?.unitPriceUsd).toBeCloseTo(0.1, 10);
  });

  it("refuses units it cannot price", () => {
    expect(mapFalPricingUnit("", 0.1)).toBeNull();
    expect(mapFalPricingUnit("tokens", 0.1)).toBeNull();
    expect(mapFalPricingUnit("seconds", Number.NaN)).toBeNull();
  });
});
