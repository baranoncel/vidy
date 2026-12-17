import { estimateFalUsd, falUsdToCoins, type FalUnit } from "@/lib/pricing";
import { defaultValues, type ToolModel } from "@/lib/tools/fal-tools";

export interface ComposerPrice {
  slug: string;
  unit: string;
  unitPriceUsd: number;
}

/** What the model picker shows about one model, read from its contract so it cannot drift from what the model really offers. */
export interface ModelFacts {
  maker: string;
  sound: boolean;
  /** Largest output size the model offers, e.g. "4K" or "1080p"; null when it has no size choice. */
  maxResolution: string | null;
  /** Longest clip in seconds; null for models without a duration choice. */
  maxSeconds: number | null;
}

/** 1 is the cheapest quarter of the list at default settings, 4 the most expensive. */
export type CostTier = 1 | 2 | 3 | 4;

const MAKERS: [RegExp, string][] = [
  [/^fal-ai\/(veo|nano-banana)/, "Google"],
  [/^google\//, "Google"],
  [/^(fal-ai\/)?minimax\//, "MiniMax"],
  [/^fal-ai\/recraft\//, "Recraft"],
  [/^kling\//, "Kuaishou"],
  [/^bytedance\//, "ByteDance"],
  [/^blackforestlabs\//, "Black Forest Labs"],
  [/^pixverse\//, "PixVerse"],
  [/^alibaba\//, "Alibaba"],
  [/^xai\//, "xAI"],
  [/^lightricks\//, "Lightricks"],
  [/^luma\//, "Luma"],
  [/^ideogram\//, "Ideogram"],
  [/^krea\//, "Krea"],
];

export function modelMaker(slug: string): string {
  const hit = MAKERS.find(([re]) => re.test(slug));
  if (hit) return hit[1];
  const first = slug.split("/")[0] ?? slug;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** "2160p" and "4k" both read as 4K; plain heights keep their "p". */
export function resolutionLabel(value: string): string {
  const v = value.toLowerCase();
  if (v === "2160p") return "4K";
  if (v === "1440p") return "2K";
  if (/^\d+k$/.test(v)) return v.toUpperCase();
  return v;
}

function selectOptions(model: ToolModel, names: string[]): string[] {
  const field = model.fields.find((f) => f.kind === "select" && names.includes(f.name));
  return field?.kind === "select" ? field.options.map((o) => o.value) : [];
}

export function modelFacts(model: ToolModel): ModelFacts {
  const sizes = selectOptions(model, ["resolution", "size"]);
  const seconds = selectOptions(model, ["duration"]).map((v) => Number.parseInt(v, 10)).filter(Number.isFinite);
  const hasAudioSwitch = model.fields.some((f) => f.kind === "toggle" && f.name === "audio");
  const notesSound = /\b(sound|audio)\b/i.test(model.note) && !/\bno sound\b/i.test(model.note);
  return {
    maker: modelMaker(model.slug),
    sound: hasAudioSwitch || notesSound,
    maxResolution: sizes.length ? resolutionLabel(sizes[sizes.length - 1]) : null,
    maxSeconds: seconds.length ? Math.max(...seconds) : null,
  };
}

/** Computational credits for one run at the model's default settings, or null without a price row. */
export function defaultRunCoins(model: ToolModel, prices: ComposerPrice[]): number | null {
  const price = prices.find((p) => p.slug === model.slug);
  if (!price) return null;
  const usd = estimateFalUsd(price.unit as FalUnit, price.unitPriceUsd, model.estimate(defaultValues(model), { mediaSeconds: {}, mediaKinds: {} }));
  return falUsdToCoins(usd);
}

/** Ranks the priced models into quarters so the picker can compare cost without printing numbers. */
export function costTiers(models: ToolModel[], prices: ComposerPrice[]): Map<string, CostTier> {
  const priced = models
    .map((m) => ({ slug: m.slug, coins: defaultRunCoins(m, prices) }))
    .filter((x): x is { slug: string; coins: number } => x.coins !== null)
    .sort((a, b) => a.coins - b.coins);
  return new Map(priced.map((x, i) => [x.slug, (1 + Math.floor((i * 4) / priced.length)) as CostTier]));
}
