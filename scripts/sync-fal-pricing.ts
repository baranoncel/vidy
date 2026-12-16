/**
 * Sync FalModel.unit / unitPriceUsd with fal's live pricing API, so coin
 * charges (3x fal cost) are computed from real prices.
 *
 *   DATABASE_URL=... FAL_KEY=... pnpm tsx scripts/sync-fal-pricing.ts [--apply]
 *
 * Without --apply it only prints the diff. With --apply it:
 *   - updates unit and price where fal reports a unit we can map,
 *   - disables models fal answers 404 for (they no longer exist),
 *   - leaves models with an unmappable unit untouched and lists them.
 * With --only-tools it checks just the models the AI tools run
 * (src/lib/tools/fal-tools.ts), leaving the rest of the catalog alone.
 * The full report is written to scripts/out/fal-pricing-report.json.
 */
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync } from "node:fs";
import { mapFalPricingUnit } from "../src/lib/fal-pricing-units";
import { FAL_TOOLS } from "../src/lib/tools/fal-tools";
import { DOCUMENTED_PRICES } from "./lib/documented-prices";
import { falKey, fetchFalPrice, sleep } from "./lib/fal-price-api";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");
const onlyTools = process.argv.includes("--only-tools");
const toolSlugs = Object.values(FAL_TOOLS).flatMap((t) => t.models.map((m) => m.slug));

async function main() {
  const key = falKey();
  const models = await prisma.falModel.findMany({ where: onlyTools ? { slug: { in: toolSlugs } } : {}, orderBy: { slug: "asc" } });
  const report = { documented: [] as unknown[], updated: [] as unknown[], unchanged: 0, gone: [] as string[], unmapped: [] as unknown[], failed: [] as unknown[] };

  for (const m of models) {
    const doc = DOCUMENTED_PRICES[m.slug];
    if (doc) {
      // Set from fal's model page, which the pricing API can't express.
      const differs = doc.unit !== m.unit || Math.abs(doc.unitPriceUsd - m.unitPriceUsd) > 1e-9;
      report.documented.push({ slug: m.slug, from: [m.unit, m.unitPriceUsd], to: [doc.unit, doc.unitPriceUsd], rule: doc.rule });
      if (apply && differs) await prisma.falModel.update({ where: { slug: m.slug }, data: { unit: doc.unit, unitPriceUsd: doc.unitPriceUsd } });
      continue;
    }
    const { price, status } = await fetchFalPrice(m.slug, key);
    await sleep(700);
    if (status === 404) {
      report.gone.push(m.slug);
      if (apply && m.enabled) await prisma.falModel.update({ where: { slug: m.slug }, data: { enabled: false } });
      continue;
    }
    if (!price) {
      report.failed.push({ slug: m.slug, status });
      continue;
    }
    if (price.currency !== "USD") {
      report.unmapped.push({ slug: m.slug, reason: `currency ${price.currency}` });
      continue;
    }
    const mapped = mapFalPricingUnit(price.unit, price.unit_price);
    if (!mapped) {
      report.unmapped.push({ slug: m.slug, falUnit: price.unit, falPrice: price.unit_price, ours: [m.unit, m.unitPriceUsd] });
      continue;
    }
    if (mapped.unit === m.unit && Math.abs(mapped.unitPriceUsd - m.unitPriceUsd) < 1e-9) {
      report.unchanged++;
      continue;
    }
    report.updated.push({ slug: m.slug, from: [m.unit, m.unitPriceUsd], to: [mapped.unit, mapped.unitPriceUsd] });
    if (apply) await prisma.falModel.update({ where: { slug: m.slug }, data: mapped });
  }

  mkdirSync("scripts/out", { recursive: true });
  writeFileSync("scripts/out/fal-pricing-report.json", JSON.stringify(report, null, 2));
  process.stdout.write(
    `${apply ? "applied" : "dry run"}: ${report.documented.length} documented, ${report.updated.length} updated, ${report.unchanged} unchanged, ` +
      `${report.gone.length} gone, ${report.unmapped.length} unmapped, ${report.failed.length} failed\n`,
  );
}

main()
  .catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
