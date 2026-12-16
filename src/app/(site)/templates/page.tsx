import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { showcaseItem, showcaseMedia } from "@/content/showcase";
import { TEMPLATES, TEMPLATE_GROUPS, templatesForTool } from "@/content/templates";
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

export default function TemplatesPage() {
  const groups = TEMPLATE_GROUPS.map((g) => ({
    ...g,
    templates: templatesForTool(g.toolId),
  })).filter((g) => g.templates.length);
  const pageLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: PAGE.title,
    url: url(PAGE.path),
    description: PAGE.description,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: TEMPLATES.length,
      itemListElement: groups
        .flatMap((g) => g.templates)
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
            <nav aria-label="Template types" className="mt-2 flex flex-wrap gap-2">
              {groups.map((g) => (
                <a
                  key={g.toolId}
                  href={`#${g.toolId}`}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-medium text-white/85 transition-colors hover:border-white/50 hover:text-white"
                >
                  {g.name}
                  <span className="tabular text-white/45">{g.templates.length}</span>
                </a>
              ))}
            </nav>
          </div>
          <HeroCollage />
        </div>
      </section>

      <div className="page grid gap-[var(--space-section)] py-[var(--space-section)]">
        {groups.map((g) => (
          <section key={g.toolId} id={g.toolId} aria-labelledby={`${g.toolId}-heading`} className="grid scroll-mt-24 gap-8">
            <div className="grid gap-2 border-t border-ink pt-5 md:grid-cols-[1fr_2fr] md:items-baseline md:gap-10">
              <h2 id={`${g.toolId}-heading`} className="h2">
                {g.name}
              </h2>
              <p className="max-w-[60ch] text-[17px] leading-relaxed text-ink-2">{g.intro}</p>
            </div>
            <ul className="columns-1 gap-6 sm:columns-2 lg:columns-3 [&>li]:mb-10 [&>li]:break-inside-avoid">
              {g.templates.map((t) => (
                <li key={t.slug}>
                  <TemplateCard template={t} />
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
