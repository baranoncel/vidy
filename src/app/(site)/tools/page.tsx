import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { liveToolsByCategory } from "@/content/tools";
import { STATIC_PAGES } from "@/lib/public-pages";
import { pageMetadata, url } from "@/lib/seo";
import { Breadcrumbs } from "@/site/Breadcrumbs";

const PAGE = STATIC_PAGES.find((p) => p.path === "/tools")!;
export const metadata: Metadata = pageMetadata(PAGE);

export default function ToolsHubPage() {
  const groups = liveToolsByCategory();
  const listLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: groups.flatMap((g) => g.tools).map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.h1, url: url(`/tools/${t.slug}`) })),
  };
  return (
    <>
      <JsonLd id="tools-list" data={listLd} />
      <section className="page grid gap-6 pb-12 pt-12">
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Features", path: "/tools" }]} />
        <h1 className="h1 max-w-[14ch]">
          Every tool, <span className="accent-serif">one</span> editor.
        </h1>
        <p className="lead max-w-[56ch]">
          Use any tool on its own, or inside a project where the result lands straight on your timeline. AI tools show their
          price in computational credits before they run.
        </p>
      </section>
      <div className="page grid gap-16">
        {groups.map(({ category, tools }) => (
          <section key={category.id} aria-labelledby={`cat-${category.id}`} className="grid gap-6 border-t border-line pt-8 lg:grid-cols-[1fr_3fr]">
            <div className="grid content-start gap-2">
              <h2 id={`cat-${category.id}`} className="h3">
                {category.name}
              </h2>
              <p className="text-sm leading-relaxed text-ink-3">{category.blurb}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {tools.map((t) => (
                <li key={t.slug}>
                  <Link
                    href={`/tools/${t.slug}`}
                    className="group grid h-full content-start gap-2 rounded-panel border border-line bg-surface p-5 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-ink-3 hover:shadow-2"
                  >
                    <span className="flex items-center justify-between font-medium">
                      {t.name}
                      <ArrowUpRight className="size-4 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                    <span className="text-sm leading-relaxed text-ink-3">{t.tagline}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
