import type { Metadata } from "next";
import Link from "next/link";
import { TEMPLATE_CATEGORIES, getTemplateCategory } from "@/content/template-categories";
import { TEMPLATES, templateHref, templatesInCategory } from "@/content/templates";
import { TemplateCard } from "@/site/templates/TemplateCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Templates", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ category?: string }> };

/** In-app template picker: every card opens its tool with the prompt, model and settings filled in. */
export default async function AppTemplatesPage({ searchParams }: Props) {
  const category = getTemplateCategory((await searchParams).category ?? "");
  const list = category ? templatesInCategory(category.id) : TEMPLATES;
  const chips = TEMPLATE_CATEGORIES.map((c) => ({ ...c, count: templatesInCategory(c.id).length })).filter((c) => c.count);
  const chip = (active: boolean) =>
    `inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors ${
      active ? "border-ink bg-ink text-surface" : "border-line text-ink-2 hover:border-ink-3 hover:text-ink"
    }`;

  return (
    <div className="grid gap-8">
      <header className="grid gap-1.5">
        <h1 className="h2">{category ? `${category.name} templates` : "Templates"}</h1>
        <p className="max-w-2xl text-ink-2">
          {category ? category.intro : `${TEMPLATES.length} real results with their exact prompt, model and settings.`} Pick one and the tool opens ready to run; change the subject or
          upload your own photo.
        </p>
      </header>
      <nav aria-label="Template categories" className="hide-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        <Link href="/app/templates" className={chip(!category)} aria-current={!category ? "page" : undefined}>
          All <span className="tabular opacity-60">{TEMPLATES.length}</span>
        </Link>
        {chips.map((c) => (
          <Link key={c.id} href={`/app/templates?category=${c.id}`} className={chip(category?.id === c.id)} aria-current={category?.id === c.id ? "page" : undefined}>
            {c.name} <span className="tabular opacity-60">{c.count}</span>
          </Link>
        ))}
      </nav>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
        {list.map((t) => (
          <li key={t.slug}>
            <TemplateCard template={t} fit="cover" href={templateHref(t)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
