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
 * The full report is written to scripts/out/fal-pricing-report.json.
 */
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync } from "node:fs";
import { mapFalPricingUnit } from "../src/lib/fal-pricing-units";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");
const key = process.env.FAL_KEY || process.env.FAL_API_KEY;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type FalPrice = { endpoint_id: string; unit_price: number; unit: string; currency: string };

async function fetchPrice(slug: string): Promise<{ price?: FalPrice; status: number }> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await fetch(`https://api.fal.ai/v1/models/pricing?endpoint_id=${encodeURIComponent(slug)}`, {
      headers: { Authorization: `Key ${key}` },
    });
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get("retry-after")) || 2 ** attempt;
      await sleep(Math.min(60, retryAfter) * 1000);
      continue;
    }
    if (!res.ok) return { status: res.status };
    const body = (await res.json()) as { prices: FalPrice[] };
    return { price: body.prices[0], status: res.status };
  }
  return { status: 429 };
}

async function main() {
  if (!key) throw new Error("FAL_KEY is not set");
  const models = await prisma.falModel.findMany({ orderBy: { slug: "asc" } });
  const report = { updated: [] as unknown[], unchanged: 0, gone: [] as string[], unmapped: [] as unknown[], failed: [] as unknown[] };

  for (const m of models) {
    const { price, status } = await fetchPrice(m.slug);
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
    `${apply ? "applied" : "dry run"}: ${report.updated.length} updated, ${report.unchanged} unchanged, ` +
      `${report.gone.length} gone, ${report.unmapped.length} unmapped, ${report.failed.length} failed\n`,
  );
}

main()
  .catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
