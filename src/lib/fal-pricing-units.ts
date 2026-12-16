import type { FalUnit } from "./pricing";

/**
 * Map a unit string from fal's pricing API (e.g. "seconds", "10 steps") to our
 * billing unit. Returns null for units we cannot price safely; callers must
 * not guess in that case.
 */
export function mapFalPricingUnit(falUnit: string, unitPrice: number): { unit: FalUnit; unitPriceUsd: number } | null {
  if (!Number.isFinite(unitPrice) || unitPrice < 0) return null;
  const u = falUnit.trim().toLowerCase();

  // "10 steps", "1000 characters": a count prefix divides the price.
  const counted = /^(\d+(?:\.\d+)?)\s*k?\s+(.+)$/.exec(u);
  if (counted) {
    const isK = /^\d+(?:\.\d+)?\s*k\s/.test(u);
    const n = Number(counted[1]) * (isK ? 1000 : 1);
    const base = counted[2];
    if (/^(characters?|chars?)$/.test(base)) return { unit: "per_1k_chars", unitPriceUsd: (unitPrice / n) * 1000 };
    const single = mapFalPricingUnit(base, unitPrice / n);
    return single;
  }

  const table: Record<string, FalUnit> = {
    second: "per_second",
    seconds: "per_second",
    "video seconds": "per_video_second",
    "audio seconds": "per_audio_second",
    minute: "per_minute",
    minutes: "per_minute",
    image: "per_image",
    images: "per_image",
    megapixel: "per_megapixel",
    megapixels: "per_megapixel",
    video: "per_video",
    videos: "per_video",
    request: "per_request",
    requests: "per_request",
    generation: "per_generation",
    generations: "per_generation",
    "compute second": "per_compute_second",
    "compute seconds": "per_compute_second",
    step: "per_step",
    steps: "per_step",
    "training run": "per_training_run",
    "training runs": "per_training_run",
  };
  const unit = table[u];
  return unit ? { unit, unitPriceUsd: unitPrice } : null;
}
