/**
 * Background removal models on fal (checked 2026-12-16). Prices are fal's
 * documented rates (https://fal.ai/models/<slug>/llms.txt, "## Pricing");
 * the DB row for each slug is per_usd at 1.0, so the estimate is the whole
 * price. Generation and editing models are in ./image-generation.ts and
 * ./image-edit.ts.
 */
import type { ToolModel } from "../fal-tools";
import { media, s } from "../field-helpers";

/* Bria RMBG 3.0: $0.018 per image. */
export const BACKGROUND_REMOVAL_MODELS: ToolModel[] = [
  {
    slug: "bria/rmbg-3",
    label: "Bria RMBG 3.0",
    note: "Bria's 3.0 cut-out model. Transparent PNG.",
    fields: [media("image", "Image", ["image"])],
    build: (v) => ({ image_url: s(v.image) }),
    estimate: () => ({ usd: 0.018 }),
  },
];
