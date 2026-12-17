import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { showcaseMedia, showcaseModelLabel } from "@/content/showcase";
import { TEMPLATE_CATEGORIES, getTemplateCategory } from "@/content/template-categories";
import { templatePreview, templatesInCategory } from "@/content/templates";
import { categoryPages } from "@/lib/public-pages";
import { pageMetadata, url, type FaqItem } from "@/lib/seo";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { FaqList } from "@/site/FaqList";
import { TemplateCard } from "@/site/templates/TemplateCard";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return TEMPLATE_CATEGORIES.filter((c) => templatesInCategory(c.id).length).map((c) => ({ category: c.id }));
}

type Params = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { category } = await params;
  const page = categoryPages().find((p) => p.path === `/templates/category/${category}`);
  const first = templatesInCategory(getTemplateCategory(category)?.id ?? "viral-effects")[0];
  if (!page || !first) return {};
  const media = showcaseMedia(templatePreview(first));
  return pageMetadata({ ...page, ogImage: media.poster ?? media.image });
}

/** Distinct model labels in order of use, for the intro line and FAQ. */
function modelsUsed(slugs: ReturnType<typeof templatesInCategory>): string[] {
  const counts = new Map<string, number>();
  for (const t of slugs) {
    const label = showcaseModelLabel(templatePreview(t));
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);
}

export default async function CategoryPage({ params }: Params) {
  const category = getTemplateCategory((await params).category);
  if (!category) notFound();
  const templates = templatesInCategory(category.id);
  if (!templates.length) notFound();
  const path = `/templates/category/${category.id}`;
  const models = modelsUsed(templates);
  const videos = templates.filter((t) => templatePreview(t).kind === "video").length;
  const others = TEMPLATE_CATEGORIES.filter((c) => c.id !== category.id && templatesInCategory(c.id).length);

  const faq: FaqItem[] = [
    {
      q: `Are these ${category.name.toLowerCase()} previews real results?`,
      a: `Yes. Every preview on this page was generated in Vidy with the prompt, model and settings shown on its template page. AI models make a new result on each run, so yours will be a close variation.`,
    },
    {
      q: `Which AI models do the ${category.name.toLowerCase()} templates use?`,
      a: `These ${templates.length} templates use ${models.slice(0, -1).join(", ")}${models.length > 1 ? " and " : ""}${models.at(-1)}. You can switch to another model before you generate.`,
    },
    {
      q: "How do I use one?",
      a: "Open a template and choose Use this template. The tool opens with the prompt and settings filled in; change the subject, upload your own photo where the template needs one, check the price and generate.",
    },
  ];

  const pageLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${category.name} templates`,
    url: url(path),
    description: category.description,
    isPartOf: { "@type": "CollectionPage", name: "Vidy templates", url: url("/templates") },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: templates.length,
      itemListElement: templates.map((t, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: `${t.name} template`,
        url: url(`/templates/${t.slug}`),
      })),
    },
  };

  return (
    <>
      <JsonLd id="template-category" data={pageLd} />
      <section aria-labelledby="category-heading" className="stage relative isolate overflow-hidden">
        <div aria-hidden="true" className="absolute -right-40 -top-56 -z-10 size-[36rem] rounded-full bg-signal/10 blur-3xl" />
        <div className="page grid gap-6 pb-14 pt-10">
          <div className="[&_a:hover]:text-white [&_nav]:text-white/50">
            <Breadcrumbs
              items={[
                { name: "Home", path: "/" },
                { name: "Templates", path: "/templates" },
                { name: category.name, path },
              ]}
            />
          </div>
          <p className="eyebrow">
            {templates.length} templates · {videos ? `${videos} video` : null}
            {videos && videos < templates.length ? " · " : null}
            {videos < templates.length ? `${templates.length - videos} image` : null} · every preview is a real run
          </p>
          <h1 id="category-heading" className="h1 max-w-[18ch] text-balance text-white">
            {category.name} templates
          </h1>
          <p className="lead max-w-[62ch]">{category.intro}</p>
          <p className="text-sm text-white/55">Made with {models.slice(0, 5).join(", ")}{models.length > 5 ? ` and ${models.length - 5} more models` : ""}.</p>
        </div>
      </section>

      <div className="page py-[var(--space-section)]">
        <ul className="columns-2 gap-4 md:columns-3 lg:columns-4 [&>li]:mb-8 [&>li]:break-inside-avoid">
          {templates.map((t) => (
            <li key={t.slug}>
              <TemplateCard template={t} />
            </li>
          ))}
        </ul>
      </div>

      <nav aria-labelledby="more-categories" className="border-t border-line">
        <div className="page grid gap-5 py-14">
          <h2 id="more-categories" className="h3">
            More template categories
          </h2>
          <ul className="flex flex-wrap gap-2">
            {others.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/templates/category/${c.id}`}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink-2 transition-colors hover:border-ink hover:text-ink"
                >
                  {c.name}
                  <span className="tabular text-ink-3">{templatesInCategory(c.id).length}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <FaqList id={`templates-${category.id}`} items={faq} />
    </>
  );
}
