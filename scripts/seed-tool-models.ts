/**
 * Add every model the AI tools use (src/lib/tools/fal-tools.ts) that is
 * missing from the FalModel table, priced from fal's live pricing API.
 *
 *   DATABASE_URL=... FAL_KEY=... pnpm tsx scripts/seed-tool-models.ts [--apply]
 *
 * Without --apply it only prints what it would add. Models whose price fal
 * does not report, or reports in a unit we cannot map, are skipped and listed:
 * a tool model without a price row cannot run, which is the safe outcome.
 */
import { PrismaClient } from "@prisma/client";
import { mapFalPricingUnit } from "../src/lib/fal-pricing-units";
import { FAL_TOOLS } from "../src/lib/tools/fal-tools";
import { DOCUMENTED_PRICES } from "./lib/documented-prices";
import { falKey, fetchFalPrice, sleep } from "./lib/fal-price-api";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");

const CATEGORY: Record<string, string> = {
  "lip-sync": "lipsync",
  "talking-avatar": "avatar",
  "video-upscaler": "upscale",
  "image-upscaler": "upscale",
  "text-to-speech": "tts",
  transcribe: "stt",
};

async function main() {
  const key = falKey();
  const wanted = Object.values(FAL_TOOLS).flatMap((t) => t.models.map((m) => ({ tool: t, model: m })));
  const existing = new Set((await prisma.falModel.findMany({ select: { slug: true } })).map((r) => r.slug));
  const missing = wanted.filter((w, i) => !existing.has(w.model.slug) && wanted.findIndex((x) => x.model.slug === w.model.slug) === i);

  const skipped: string[] = [];
  for (const { tool, model } of missing) {
    const documented = DOCUMENTED_PRICES[model.slug];
    const { price, status } = documented ? { price: undefined, status: 200 } : await fetchFalPrice(model.slug, key);
    if (!documented) await sleep(700);
    const mapped = documented ? { unit: documented.unit, unitPriceUsd: documented.unitPriceUsd } : (price && price.currency === "USD" ? mapFalPricingUnit(price.unit, price.unit_price) : null);
    if (!mapped) {
      skipped.push(`${model.slug} (status ${status}${price ? `, unit "${price.unit}" ${price.currency}` : ""})`);
      continue;
    }
    process.stdout.write(`${apply ? "add" : "would add"} ${model.slug}: ${mapped.unit} ${mapped.unitPriceUsd}\n`);
    if (!apply) continue;
    await prisma.falModel.create({
      data: {
        slug: model.slug,
        category: CATEGORY[tool.id] ?? tool.output,
        displayName: model.label,
        description: model.note,
        unit: mapped.unit,
        unitPriceUsd: mapped.unitPriceUsd,
        capabilities: {},
        features: [`tool:${tool.id}`],
      },
    });
  }
  process.stdout.write(`${missing.length} missing, ${missing.length - skipped.length} priced, ${skipped.length} skipped\n`);
  for (const s of skipped) process.stdout.write(`  skipped ${s}\n`);
}

main()
  .catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
