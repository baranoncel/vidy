import type { Metadata } from "next";
import { appFalTools, LIVE_TOOLS, TOOL_CATEGORIES } from "@/content/tools";
import { appHrefFor } from "@/site/tools/app-href";
import { ToolTile } from "@/site/tools/ToolTile";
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
  const studios = LIVE_TOOLS.filter((t) => t.runner.kind === "studio" || t.runner.kind === "agent-edit");
  const groups = TOOL_CATEGORIES.map((c) => ({ category: c, tools: tools.filter((t) => t.category === c.id) })).filter((g) => g.tools.length);

  return (
    <div className="grid gap-10">
      <header className="grid gap-1.5">
        <h1 className="h2">AI tools</h1>
        <p className="max-w-2xl text-ink-2">AI agents that make whole sets, and single-step tools. Every run shows its price in computational credits first, and failed runs are refunded.</p>
      </header>
      {studios.length ? (
        <section aria-labelledby="cat-studios" className="grid gap-4">
          <div className="grid gap-0.5">
            <h2 id="cat-studios" className="h3">
              AI agents
            </h2>
            <p className="text-sm text-ink-3">Guided studios that plan with AI, then make a whole set for you.</p>
          </div>
          <ul className="grid gap-x-4 gap-y-7 grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {studios.map((t) => (
              <li key={t.slug}>
                <ToolTile tool={t} href={appHrefFor(t)} vertical />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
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
            <ul className="grid gap-x-4 gap-y-7 grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {list.map((t) => (
                <li key={t.slug}>
                  <ToolTile tool={t} href={t.href} vertical />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
