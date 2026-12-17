import "server-only";
import { prisma } from "./db";
import { log } from "./logger";
import { estimateFalUsd, falUsdToCoins, type FalUnit } from "./pricing";
import { defaultValues, getFalTool, getToolModel, type Measured, type ToolModel, type Values } from "./tools/fal-tools";

/**
 * A concrete run used to quote a price: the tool's own estimate turns it into
 * coins, so audio surcharges, rounding and size tiers are always included.
 */
interface PriceExample {
  basis: string | ((model: ToolModel) => string);
  values?: Values;
  measured?: Partial<Measured>;
}

const minuteOf = (field: string, kind: "audio" | "video"): Partial<Measured> => ({ mediaSeconds: { [field]: 60 }, mediaKinds: { [field]: kind } });
/** A source video of this length, 720 x 1280 at 30 fps. */
const clipOf = (s: number): Partial<Measured> => ({ mediaSeconds: { video: s }, mediaKinds: { video: "video" }, mediaFrames: { video: { width: 720, height: 1280, fps: 30 } } });
const clipSeconds = (model: ToolModel) => Number(String(defaultValues(model).duration ?? "").replace("s", ""));

/** "for a 5 s 1080p clip with sound": the length and quality the quote uses, and sound only where the model makes it. */
function clipBasis(model: ToolModel): string {
  const quality = model.fields.find((f) => f.kind === "select" && f.name === "resolution");
  const qualityLabel = quality?.kind === "select" ? quality.options.find((o) => o.value === quality.default)?.label : undefined;
  const sound = model.fields.some((f) => f.name === "audio") ? " with sound" : "";
  // Models with a fixed clip length have no length field.
  const length = Number.isFinite(clipSeconds(model)) && clipSeconds(model) > 0 ? `${clipSeconds(model)} s ` : "";
  return `for a ${length}${qualityLabel ? `${qualityLabel} ` : ""}clip${sound}`;
}

/** Music models with a length setting are quoted per minute; the rest make one track or song per run. */
const musicBasis = (model: ToolModel) => (model.fields.some((f) => f.kind === "number" && f.name === "length") ? "per minute of music" : "per track");
/** An uploaded photo of this size. */
const photoOf = (width: number, height: number): Partial<Measured> => ({ mediaKinds: { image: "image" }, mediaFrames: { image: { width, height, fps: null } } });

const PRICE_EXAMPLES: Record<string, PriceExample> = {
  "text-to-video": { basis: clipBasis, values: { audio: true } },
  "image-to-video": { basis: clipBasis, values: { audio: true } },
  "frames-to-video": { basis: clipBasis, values: { audio: true } },
  "reference-to-video": { basis: clipBasis, values: { audio: true } },
  "ai-video-edit": { basis: "for a 5 s clip", measured: clipOf(5) },
  "extend-video": { basis: (model) => `to add ${clipSeconds(model)} s to a 5 s clip`, values: { audio: true }, measured: clipOf(5) },
  "motion-transfer": { basis: "for a 5 s motion video", measured: clipOf(5) },
  "face-swap-video": { basis: "for a clip up to 5 s", measured: clipOf(5) },
  "video-to-sound-effects": { basis: "for a 10 s video", measured: clipOf(10) },
  "video-dubbing": { basis: "per minute of video", measured: minuteOf("video", "video") },
  "ai-image-generator": { basis: "per image", values: { count: 1 } },
  "ai-image-editor": { basis: "per image" },
  "text-to-speech": { basis: "per 1,000 characters", values: { text: "x".repeat(1000) } },
  "ai-music-generator": { basis: musicBasis, values: { length: 60 } },
  "sound-effects-generator": { basis: "per 10 seconds of sound", values: { length: 10 } },
  "lip-sync": { basis: "per minute of video", measured: { mediaSeconds: { video: 60, audio: 60 }, mediaKinds: { video: "video", audio: "audio" } } },
  "talking-avatar": { basis: "per minute of video", measured: minuteOf("audio", "audio") },
  "video-upscaler": {
    basis: "per minute, up to 1080p at 30 fps",
    measured: { ...minuteOf("video", "video"), mediaFrames: { video: { width: 960, height: 540, fps: 30 } } },
  },
  "image-upscaler": { basis: "per image, up to 24 MP out", measured: { mediaFrames: { image: { width: 2000, height: 3000, fps: null } } }, values: { factor: "2" } },
  "background-remover": { basis: "per image" },
  "relight-photo": { basis: "per photo", measured: photoOf(1024, 1536) },
  "change-photo-angle": { basis: "per photo", measured: photoOf(1024, 1536) },
  "clean-audio": { basis: "per minute of audio", measured: minuteOf("source", "audio") },
  transcribe: { basis: "per minute of speech", measured: minuteOf("source", "audio") },
};

export interface ModelPrice {
  slug: string;
  label: string;
  note: string;
  coins: number;
  /** What the coins buy, e.g. "per minute of speech". */
  basis: string;
}

/** Coins for one example run of every model a fal tool offers, from the live price table. Tools without an example show no price. */
export async function falToolPrices(toolId: string): Promise<ModelPrice[]> {
  const tool = getFalTool(toolId);
  const example = PRICE_EXAMPLES[toolId];
  if (!tool || !example) return [];
  const rows = await falToolRawPrices(toolId).catch((err: unknown) => {
    log.error("tool price lookup failed", { toolId, err: String(err) });
    return [];
  });
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const measured: Measured = { mediaSeconds: {}, mediaKinds: {}, ...example.measured };
  return tool.models.flatMap((model) => {
    const row = bySlug.get(model.slug);
    if (!row) return [];
    const params = model.estimate({ ...defaultValues(model), ...example.values }, measured);
    const coins = falUsdToCoins(estimateFalUsd(row.unit as FalUnit, row.unitPriceUsd, params));
    const basis = typeof example.basis === "function" ? example.basis(model) : example.basis;
    return [{ slug: model.slug, label: model.label, note: model.note, coins, basis }];
  });
}

/** Coins for one example run of a single tool model, for price lists outside the tool page. */
export async function exampleCoins(toolId: string, slug: string, values: Values = {}, measured: Partial<Measured> = {}): Promise<number | null> {
  const tool = getFalTool(toolId);
  if (!tool) return null;
  const model = getToolModel(tool, slug);
  const row = (await falToolRawPrices(toolId)).find((r) => r.slug === model.slug);
  if (!row) return null;
  const params = model.estimate({ ...defaultValues(model), ...values }, { mediaSeconds: {}, mediaKinds: {}, ...measured });
  return falUsdToCoins(estimateFalUsd(row.unit as FalUnit, row.unitPriceUsd, params));
}

export interface RawModelPrice {
  slug: string;
  unit: string;
  unitPriceUsd: number;
}

/**
 * How long one read of the price table is reused. Prerendering hundreds of
 * pages asks for prices on every page; sharing one read per process keeps that
 * to a single database connection. Charges read the price fresh in jobs.ts, so
 * only the shown estimate can lag a price change, by at most this long.
 */
const PRICE_TABLE_TTL_MS = 60_000;
let priceTable: { readAt: number; rows: Promise<RawModelPrice[]> } | null = null;

function enabledPriceTable(): Promise<RawModelPrice[]> {
  if (priceTable && Date.now() - priceTable.readAt < PRICE_TABLE_TTL_MS) return priceTable.rows;
  const rows = prisma.falModel.findMany({ where: { enabled: true }, select: { slug: true, unit: true, unitPriceUsd: true } });
  const entry = { readAt: Date.now(), rows };
  priceTable = entry;
  // A failed read is not reused: the next caller tries again.
  rows.catch(() => {
    if (priceTable === entry) priceTable = null;
  });
  return rows;
}

/** Forgets the shared price table, for tests that change prices. */
export function clearPriceTable(): void {
  priceTable = null;
}

/** Unit and fal price per model, for the in-app cost estimate. Models without a price row are left out and cannot be run. */
export async function falToolRawPrices(toolId: string): Promise<RawModelPrice[]> {
  const tool = getFalTool(toolId);
  if (!tool) return [];
  const slugs = new Set(tool.models.map((m) => m.slug));
  return (await enabledPriceTable()).filter((r) => slugs.has(r.slug));
}
