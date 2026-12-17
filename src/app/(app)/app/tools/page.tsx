import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { appFalTools, TOOL_CATEGORIES } from "@/content/tools";
import { generatorPath } from "@/lib/tools/generator";
import { EmptyState } from "@/ui/feedback";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI tools", robots: { index: false, follow: false } };

export default function AppToolsPage() {
  // The video and image methods all open one generator each, so each generator is listed once.
  const seen = new Set<string>();
  const tools = appFalTools()
    .map((t) => ({ ...t, href: generatorPath(t.runner.toolId) ?? `/app/tools/${t.slug}` }))
    .filter((t) => !seen.has(t.href) && seen.add(t.href));
  const groups = TOOL_CATEGORIES.map((c) => ({ category: c, tools: tools.filter((t) => t.category === c.id) })).filter((g) => g.tools.length);

  return (
    <div className="grid gap-10">
      <header className="grid gap-1.5">
        <h1 className="h2">AI tools</h1>
        <p className="max-w-2xl text-ink-2">Single-step AI jobs. Each one shows its price in computational credits before it runs, and failed runs are refunded.</p>
      </header>
      {groups.length === 0 ? (
        <EmptyState title="No tools yet">AI tools appear here once they are ready.</EmptyState>
      ) : (
        groups.map(({ category, tools: list }) => (
          <section key={category.id} aria-labelledby={`cat-${category.id}`} className="grid gap-4">
            <div className="grid gap-0.5">
              <h2 id={`cat-${category.id}`} className="h3">
                {category.name}
              </h2>
              <p className="text-sm text-ink-3">{category.blurb}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((t) => (
                <li key={t.slug}>
                  <Link
                    href={t.href}
                    className="group grid h-full gap-1.5 rounded-panel border border-line bg-surface p-4 transition-[box-shadow,border-color] hover:border-line-strong hover:shadow-2"
                  >
                    <span className="flex items-center justify-between gap-2 font-medium">
                      {t.name}
                      <ArrowUpRight className="size-4 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                    <span className="text-sm text-ink-3">{t.tagline}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
