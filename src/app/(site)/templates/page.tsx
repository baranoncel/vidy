import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { showcaseItem, showcaseMedia } from "@/content/showcase";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TEMPLATE_CATEGORIES } from "@/content/template-categories";
import { TEMPLATES, templatesInCategory } from "@/content/templates";
import { STATIC_PAGES } from "@/lib/public-pages";
import { pageMetadata, url, type FaqItem } from "@/lib/seo";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { FaqList } from "@/site/FaqList";
import { LoopVideo } from "@/site/media/LoopVideo";
import { TemplateCard } from "@/site/templates/TemplateCard";

const PAGE = STATIC_PAGES.find((p) => p.path === "/templates")!;
export const metadata: Metadata = pageMetadata(PAGE);

/** Hero collage: one tall clip and two wide ones, all template previews. */
const HERO_CLIPS = ["tpl-ugc-testimonial", "tpl-anime-action", "tpl-cinematic-drone"] as const;

function HeroCollage() {
  const [tall, ...wide] = HERO_CLIPS.map(showcaseItem);
  const clip = (id: string, eager = false) => {
    const item = showcaseItem(id);
    const media = showcaseMedia(item);
    return <LoopVideo src={media.preview!} poster={media.poster!} width={item.width} height={item.height} label={item.title} eager={eager} />;
  };
  return (
    <div aria-hidden="true" className="hidden grid-cols-[0.8fr_1fr] items-center gap-4 md:grid">
      <div className="overflow-hidden rounded-media shadow-3 ring-1 ring-white/10">{clip(tall.id, true)}</div>
      <div className="grid gap-4">
        {wide.map((w, i) => (
          <div key={w.id} className={`overflow-hidden rounded-media shadow-3 ring-1 ring-white/10 ${i === 0 ? "-translate-x-6" : "translate-x-2"}`}>
            {clip(w.id)}
          </div>
        ))}
      </div>
    </div>
  );
}

const FAQ: FaqItem[] = [
  {
    q: "What is a Vidy template?",
    a: "A template is a ready-made setup for one of Vidy's AI tools: the model, the settings and the full prompt, shown with the real result it produced. Opening it fills in the tool so you only change what you need.",
  },
  {
    q: "Do templates cost anything?",
    a: "Opening and reading a template is free. Running it costs computational credits like any other run, and the exact price for your settings is shown before you generate. Each template page shows the price for its settings.",
  },
  {
    q: "Can I use my own photo?",
    a: "Yes. Image to video and image editing templates open with the prompt and settings ready, and you upload your own image in place of the one the preview started from.",
  },
  {
    q: "Will I get the same result as the preview?",
    a: "You get the same model, prompt and settings, but AI models produce a new result on every run, so expect a close variation rather than an identical copy.",
  },
];

/** Cards per category on this page; the category page shows them all. */
const PER_CATEGORY = 4;

export default function TemplatesPage() {
  const groups = TEMPLATE_CATEGORIES.map((c) => ({ ...c, templates: templatesInCategory(c.id) })).filter((g) => g.templates.length);
  const pageLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: PAGE.title,
    url: url(PAGE.path),
    description: PAGE.description,
    hasPart: groups.map((g) => ({ "@type": "CollectionPage", name: `${g.name} templates`, url: url(`/templates/category/${g.id}`) })),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: TEMPLATES.length,
      itemListElement: groups
        .flatMap((g) => g.templates.slice(0, PER_CATEGORY))
        .map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: `${t.name} template`,
          url: url(`/templates/${t.slug}`),
        })),
    },
  };

  return (
    <>
      <JsonLd id="templates" data={pageLd} />
      <section aria-labelledby="templates-heading" className="stage relative isolate overflow-hidden">
        <div aria-hidden="true" className="absolute -right-48 -top-56 -z-10 size-[40rem] rounded-full bg-signal/10 blur-3xl" />
        <div className="page grid gap-12 pb-16 pt-10 md:grid-cols-[1.15fr_1fr] md:items-center">
          <div className="grid content-start gap-6">
            <div className="[&_a:hover]:text-white [&_nav]:text-white/50">
              <Breadcrumbs
                items={[
                  { name: "Home", path: "/" },
                  { name: "Templates", path: "/templates" },
                ]}
              />
            </div>
            <p className="eyebrow">{TEMPLATES.length} templates · every preview is a real run</p>
            <h1 id="templates-heading" className="h1 max-w-[15ch] text-balance text-white">
              Start from a result you <span className="accent-serif">like</span>.
            </h1>
            <p className="lead max-w-[58ch]">
              Each template shows what it made, the exact prompt, the model and the settings. Open one and the tool is filled in; change the subject, upload
              your own photo where it needs one, and generate.
            </p>
            <p className="text-sm text-white/55">{groups.length} categories, from viral effects and UGC ads to posters and storyboards.</p>
          </div>
          <HeroCollage />
        </div>
      </section>

      <nav aria-label="Template categories" className="sticky top-16 z-30 border-b border-line bg-paper/90 backdrop-blur-md lg:top-[6.5rem]">
        <ul className="page flex gap-2 overflow-x-auto py-3 [scrollbar-width:none]">
          {groups.map((g) => (
            <li key={g.id} className="shrink-0">
              <a
                href={`#${g.id}`}
                className="inline-flex h-9 items-center gap-2 rounded-full border border-line px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-ink hover:text-ink"
              >
                {g.name}
                <span className="tabular text-ink-3">{g.templates.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="page grid gap-20 py-[var(--space-section)]">
        {groups.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-heading`} className="grid scroll-mt-36 gap-7 lg:scroll-mt-48">
            <div className="grid gap-3 border-t border-ink pt-5 md:grid-cols-[1fr_auto] md:items-end md:gap-10">
              <div className="grid gap-2">
                <h2 id={`${g.id}-heading`} className="h2">
                  <Link href={`/templates/category/${g.id}`} className="hover:underline hover:decoration-2 hover:underline-offset-4">
                    {g.name}
                  </Link>
                </h2>
                <p className="max-w-[62ch] text-[17px] leading-relaxed text-ink-2">{g.intro}</p>
              </div>
              <Link
                href={`/templates/category/${g.id}`}
                className="inline-flex h-10 items-center gap-2 self-end rounded-full bg-ink px-4 text-sm font-medium text-surface transition-transform hover:-translate-y-0.5"
              >
                All {g.templates.length} {g.name.toLowerCase()} templates <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
              {g.templates.slice(0, PER_CATEGORY).map((t) => (
                <li key={t.slug}>
                  <TemplateCard template={t} fit="cover" />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <FaqList id="templates" items={FAQ} />
    </>
  );
}
