import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { modelPages, type ModelPage } from "@/content/models";
import { showcaseStill } from "@/content/showcase";
import { log } from "@/lib/logger";
import { pageMetadata, url } from "@/lib/seo";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { ModelMark } from "@/ui/model-mark";
import { CompareTable } from "./CompareTable";
import { familyPrices, lowestRunCoins } from "./from-price";

export const revalidate = 3600;

export const metadata: Metadata = pageMetadata({
  path: "/models",
  title: "AI Video and Image Models: Kling, Veo, Seedance and More",
  description: "Every AI video and image model in Vidy, with the inputs each one takes, its top quality and clip length, and real results made with it.",
});

function ModelCard({ m }: { m: ModelPage }) {
  const cover = m.examples.find((e) => e.kind === (m.kind === "video" ? "video" : "image")) ?? m.examples[0];
  return (
    <Link href={`/models/${m.slug}`} className="group grid overflow-hidden rounded-feature border border-line bg-surface transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-2">
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-3">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- CDN still with known size
          <img src={showcaseStill(cover)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_30%_20%,var(--color-signal-soft),transparent_60%)]">
            <ModelMark slug={m.family.id} className="size-14" />
          </div>
        )}
        <span className="absolute left-3 top-3">
          <ModelMark slug={m.family.id} className="size-9 shadow-2" />
        </span>
      </div>
      <div className="grid gap-2 p-4">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-semibold tracking-tight">{m.label}</span>
          <ArrowUpRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
        <span className="text-[13px] text-ink-3">{m.maker}</span>
        <span className="flex flex-wrap gap-1">
          {m.inputs.map((i) => (
            <span key={i} className="rounded-full bg-surface-2 px-2 py-0.5 text-[12px] font-medium text-ink-2">
              {i}
            </span>
          ))}
          {m.maxResolution ? <span className="rounded-full border border-line px-2 py-0.5 text-[12px] text-ink-3">{m.maxResolution}</span> : null}
          {m.sound ? <span className="rounded-full border border-line px-2 py-0.5 text-[12px] text-ink-3">Sound</span> : null}
        </span>
      </div>
    </Link>
  );
}

/** Prices for the comparison table; null when the price table cannot be read, so the page still renders without them. */
async function comparePrices(pages: ModelPage[]): Promise<Map<string, number | null> | null> {
  try {
    const priced = await Promise.all(pages.map(async (m) => [m.slug, lowestRunCoins(m, await familyPrices(m))] as const));
    return new Map(priced);
  } catch (err) {
    log.error("models compare: price lookup failed", { err: String(err) });
    return null;
  }
}

export default async function ModelsPage() {
  const pages = modelPages();
  const prices = await comparePrices(pages);
  const groups = [
    { id: "video" as const, name: "Video models", lead: "Each one runs from a prompt, and most also from a start frame, an end frame or your own characters and products.", list: pages.filter((m) => m.kind === "video") },
    { id: "image" as const, name: "Image models", lead: "Create from a prompt, or add your photos to edit them or place them in a new scene.", list: pages.filter((m) => m.kind === "image") },
  ];
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "AI video and image models",
    url: url("/models"),
    mainEntity: { "@type": "ItemList", itemListElement: pages.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.label, url: url(`/models/${m.slug}`) })) },
  };
  return (
    <>
      <JsonLd id="models" data={ld} />
      <section className="stage relative isolate overflow-hidden">
        <div aria-hidden="true" className="absolute -left-40 -top-48 -z-10 size-[34rem] rounded-full bg-signal/10 blur-3xl" />
        <div className="page grid gap-5 pb-16 pt-10">
          <div className="[&_a:hover]:text-white [&_nav]:text-white/50">
            <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Models", path: "/models" }]} />
          </div>
          <p className="eyebrow">{pages.length} models</p>
          <h1 className="h1 max-w-[18ch] text-balance text-white">Every top AI video and image model, in one place</h1>
          <p className="lead max-w-[60ch]">Pick a model by what it takes and what it makes. Each page shows real results we made with it and opens the generator ready to go.</p>
        </div>
      </section>
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`${g.id}-heading`} className="page grid gap-6 pt-[var(--space-section)]">
          <div className="grid gap-1.5">
            <h2 id={`${g.id}-heading`} className="h2">
              {g.name}
            </h2>
            <p className="max-w-2xl text-ink-2">{g.lead}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {g.list.map((m) => (
              <ModelCard key={m.slug} m={m} />
            ))}
          </div>
        </section>
      ))}
      <section aria-labelledby="compare-heading" className="page grid gap-6 py-[var(--space-section)]">
        <div className="grid gap-1.5">
          <h2 id="compare-heading" className="h2">
            Compare the models
          </h2>
          <p className="max-w-2xl text-ink-2">
            {prices
              ? "Inputs, top quality and clip length side by side. From is the cheapest run at default settings, the same figure as on each model page; the generator shows the exact price for your settings before you start."
              : "Inputs, top quality and clip length side by side. Each model page and the generator show the price before you start."}
          </p>
        </div>
        {groups.map((g) => (
          <CompareTable key={g.id} caption={g.name} kind={g.id} rows={g.list.map((m) => ({ model: m, fromCoins: prices?.get(m.slug) ?? null }))} priced={prices !== null} />
        ))}
      </section>
    </>
  );
}
