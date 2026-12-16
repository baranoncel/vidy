import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { LIVE_TOOLS, TOOL_CATEGORIES, getLiveTool, relatedLiveTools } from "@/content/tools";
import { pageMetadata, url } from "@/lib/seo";
import { falToolPrices } from "@/lib/tool-prices";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { FaqList } from "@/site/FaqList";
import { appHrefFor } from "@/site/tools/app-href";
import { Button } from "@/ui/button";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return LIVE_TOOLS.map((t) => ({ slug: t.slug }));
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const tool = getLiveTool((await params).slug);
  if (!tool) return {};
  return pageMetadata({ path: `/tools/${tool.slug}`, title: tool.title, description: tool.description });
}

export default async function ToolPageView({ params }: Params) {
  const tool = getLiveTool((await params).slug);
  if (!tool) notFound();
  const category = TOOL_CATEGORIES.find((c) => c.id === tool.category)!;
  const prices = tool.runner.kind === "fal" ? await falToolPrices(tool.runner.toolId) : [];
  const related = relatedLiveTools(tool);
  const href = appHrefFor(tool);
  const path = `/tools/${tool.slug}`;

  const appLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `Vidy ${tool.name}`,
    url: url(path),
    description: tool.description,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web browser",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free plan with 500 starter coins" },
  };

  return (
    <>
      <JsonLd id="tool-app" data={appLd} />
      <section className="grain">
        <div className="page grid gap-8 pb-16 pt-12">
          <Breadcrumbs
            items={[
              { name: "Home", path: "/" },
              { name: "Tools", path: "/tools" },
              { name: tool.name, path },
            ]}
          />
          <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <div className="grid gap-6">
              <p className="eyebrow">{category.name}</p>
              <h1 className="h1 max-w-[18ch] text-balance">{tool.h1}</h1>
              <p className="lead max-w-[52ch]">{tool.tagline}</p>
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="xl" variant={tool.category === "agents" ? "signal" : "primary"}>
                  <Link href={href}>
                    Open {tool.name.toLowerCase()} <ArrowRight />
                  </Link>
                </Button>
                <span className="text-sm text-ink-3">Free account, 500 coins to start</span>
              </div>
            </div>
            {prices.length ? (
              <aside aria-label="Models and prices" className="grid gap-2 rounded-feature border border-line bg-surface p-5 shadow-1">
                <p className="eyebrow">Models and prices</p>
                <ul className="divide-y divide-line">
                  {prices.map((p) => (
                    <li key={p.slug} className="grid gap-0.5 py-3">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="font-medium">{p.label}</span>
                        <span className="tabular whitespace-nowrap text-sm">
                          {p.coins.toLocaleString("en-US")} coins {p.basis}
                        </span>
                      </div>
                      <span className="text-[13px] text-ink-3">{p.note}</span>
                    </li>
                  ))}
                </ul>
              </aside>
            ) : null}
          </div>
        </div>
      </section>

      <section aria-label="About this tool" className="page grid gap-12 py-[var(--space-section)] lg:grid-cols-[1fr_1fr]">
        <div className="grid content-start gap-5 text-[17px] leading-relaxed text-ink-2">
          {tool.intro.map((p) => (
            <p key={p.slice(0, 32)}>{p}</p>
          ))}
        </div>
        <ol aria-label="How it works" className="grid content-start gap-6">
          {tool.steps.map((s, i) => (
            <li key={s.name} className="grid grid-cols-[3rem_1fr] gap-4 border-t border-line pt-5">
              <span className="display text-[2.6rem] leading-none text-ink-3">{i + 1}</span>
              <div className="grid gap-1">
                <h2 className="text-lg font-semibold tracking-tight">{s.name}</h2>
                <p className="leading-relaxed text-ink-2">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="highlights-heading" className="border-y border-line bg-surface-2/50">
        <div className="page grid gap-10 py-[var(--space-section)]">
          <h2 id="highlights-heading" className="h2 max-w-[20ch]">
            Why use Vidy for this
          </h2>
          <ul className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {tool.highlights.map((h) => (
              <li key={h.title} className="grid content-start gap-2 border-t border-ink pt-4">
                <h3 className="font-semibold">{h.title}</h3>
                <p className="text-[15px] leading-relaxed text-ink-2">{h.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <FaqList id={`tool-${tool.slug}`} items={tool.faq} />

      {related.length ? (
        <section aria-labelledby="related-heading" className="page">
          <h2 id="related-heading" className="h3 mb-6">
            Related tools
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => (
              <li key={r.slug}>
                <Link
                  href={`/tools/${r.slug}`}
                  className="group grid h-full gap-2 rounded-panel border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-ink-3 hover:shadow-2"
                >
                  <span className="flex items-center justify-between font-medium">
                    {r.name}
                    <ArrowUpRight className="size-4 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm leading-relaxed text-ink-3">{r.tagline}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
