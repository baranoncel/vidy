/**
 * Make the FalModel table match the models the AI tools use
 * (src/lib/tools/fal-tools.ts):
 *   - adds every missing model, priced from scripts/lib/documented-prices.ts
 *     or else from fal's live pricing API;
 *   - corrects an existing row whose unit or price differs from its
 *     documented price (the tool estimate depends on it);
 *   - tags every row with `tool:<id>` for each tool that offers it.
 *
 *   DATABASE_URL=... FAL_KEY=... pnpm tsx scripts/seed-tool-models.ts [--apply]
 *
 * Without --apply it only prints what it would change. Models whose price fal
 * does not report, or reports in a unit we cannot map, are skipped and listed:
 * a tool model without a price row cannot run, which is the safe outcome.
 */
import { PrismaClient } from "@prisma/client";
import { mapFalPricingUnit } from "../src/lib/fal-pricing-units";
import { FAL_TOOLS, type FalTool, type ToolModel } from "../src/lib/tools/fal-tools";
import { DOCUMENTED_PRICES } from "./lib/documented-prices";
import { falKey, fetchFalPrice, sleep } from "./lib/fal-price-api";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");
const PRICE_EPSILON = 1e-9;

const CATEGORY: Record<string, string> = {
  "lip-sync": "lipsync",
  "talking-avatar": "avatar",
  "video-upscaler": "upscale",
  "image-upscaler": "upscale",
  "text-to-speech": "tts",
  transcribe: "stt",
};

interface Wanted {
  /** The first tool that offers the model decides its category and display text. */
  tool: FalTool;
  model: ToolModel;
  tags: string[];
}

/** Every tool model by slug, with a `tool:<id>` tag for each tool that offers it. */
function wantedModels(): Map<string, Wanted> {
  const bySlug = new Map<string, Wanted>();
  for (const tool of Object.values(FAL_TOOLS)) {
    for (const model of tool.models) {
      const tag = `tool:${tool.id}`;
      const seen = bySlug.get(model.slug);
      if (!seen) bySlug.set(model.slug, { tool, model, tags: [tag] });
      else if (!seen.tags.includes(tag)) bySlug.set(model.slug, { ...seen, tags: [...seen.tags, tag] });
    }
  }
  return bySlug;
}

async function priceFor(slug: string, key: string): Promise<{ unit: string; unitPriceUsd: number } | { skipped: string }> {
  const documented = DOCUMENTED_PRICES[slug];
  if (documented) return { unit: documented.unit, unitPriceUsd: documented.unitPriceUsd };
  const { price, status } = await fetchFalPrice(slug, key);
  await sleep(700);
  const mapped = price && price.currency === "USD" ? mapFalPricingUnit(price.unit, price.unit_price) : null;
  return mapped ?? { skipped: `${slug} (status ${status}${price ? `, unit "${price.unit}" ${price.currency}` : ""})` };
}

const out = (line: string) => process.stdout.write(`${line}\n`);

async function main() {
  const key = falKey();
  const host = new URL(process.env.DATABASE_URL ?? "postgres://unset").hostname;
  out(`${apply ? "Applying to" : "Dry run against"} database host ${host}`);

  const wanted = wantedModels();
  const rows = await prisma.falModel.findMany({ where: { slug: { in: [...wanted.keys()] } }, select: { slug: true, unit: true, unitPriceUsd: true, features: true } });
  const existing = new Map(rows.map((r) => [r.slug, r]));
  const verb = (did: string, would: string) => (apply ? did : would);
  const counts = { added: 0, repriced: 0, tagged: 0 };
  const skipped: string[] = [];

  for (const [slug, { tool, model, tags }] of wanted) {
    const row = existing.get(slug);
    if (!row) {
      const price = await priceFor(slug, key);
      if ("skipped" in price) {
        skipped.push(price.skipped);
        continue;
      }
      out(`${verb("added", "would add")} ${slug}: ${price.unit} ${price.unitPriceUsd} [${tags.join(", ")}]`);
      counts.added++;
      if (apply) {
        await prisma.falModel.create({
          data: {
            slug,
            category: CATEGORY[tool.id] ?? tool.output,
            displayName: model.label,
            description: model.note,
            unit: price.unit,
            unitPriceUsd: price.unitPriceUsd,
            capabilities: {},
            features: tags,
          },
        });
      }
      continue;
    }

    const doc = DOCUMENTED_PRICES[slug];
    if (doc && (doc.unit !== row.unit || Math.abs(doc.unitPriceUsd - row.unitPriceUsd) > PRICE_EPSILON)) {
      out(`${verb("repriced", "would reprice")} ${slug}: ${row.unit} ${row.unitPriceUsd} -> ${doc.unit} ${doc.unitPriceUsd}`);
      counts.repriced++;
      if (apply) await prisma.falModel.update({ where: { slug }, data: { unit: doc.unit, unitPriceUsd: doc.unitPriceUsd } });
    }
    const missingTags = tags.filter((t) => !row.features.includes(t));
    if (missingTags.length) {
      out(`${verb("tagged", "would tag")} ${slug}: + ${missingTags.join(", ")}`);
      counts.tagged++;
      if (apply) await prisma.falModel.update({ where: { slug }, data: { features: [...row.features, ...missingTags] } });
    }
  }

  out(`${wanted.size} tool models: ${counts.added} ${verb("added", "to add")}, ${counts.repriced} ${verb("repriced", "to reprice")}, ${counts.tagged} ${verb("tagged", "to tag")}, ${skipped.length} skipped`);
  for (const s of skipped) out(`  skipped ${s}`);
}

main()
  .catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
