import type { Metadata } from "next";
import { SoundButton } from "@/site/media/SoundButton";
import { ExpandButton } from "@/ui/lightbox";
import { showcaseLightbox } from "@/ui/lightbox-attrs";
import Link from "next/link";
import { TEMPLATE_BRINGS, type TemplateBrings } from "@/content/template-catalog/brings";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { showcaseMedia, type ShowcaseItem, showcaseStill } from "@/content/showcase";
import { getTemplateCategory } from "@/content/template-categories";
import {
  TEMPLATES,
  TEMPLATE_USES,
  getTemplate,
  relatedTemplates,
  templateHref,
  templateInputs,
  templatePreview,
  templateRunValues,
  templateSettings,
  type Template,
} from "@/content/templates";
import { getLiveTool } from "@/content/tools";
import { templatePages } from "@/lib/public-pages";
import { howToLd, pageMetadata, url } from "@/lib/seo";
import { exampleCoins } from "@/lib/tool-prices";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { LoopVideo } from "@/site/media/LoopVideo";
import { mediaObjectLd } from "@/site/showcase/showcase-ld";
import { CopyPrompt } from "@/site/templates/CopyPrompt";
import { TemplateCard } from "@/site/templates/TemplateCard";
import { Button } from "@/ui/button";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ slug: t.slug }));
}

type Params = { params: Promise<{ slug: string }> };

const pageFor = (slug: string) => templatePages().find((p) => p.path === `/templates/${slug}`);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const t = getTemplate(slug);
  const page = pageFor(slug);
  if (!t || !page) return {};
  const media = showcaseMedia(templatePreview(t));
  return pageMetadata({ ...page, ogImage: media.poster ?? media.image });
}

/** "text to video", "AI image editor": tool names mid-sentence, keeping acronyms. */
const inSentence = (name: string) => (/^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

/** The visible how-to steps, also published as HowTo JSON-LD. */
/** "your product and your creator" */
function slotList(brings: TemplateBrings): string {
  return brings.slots.map((s) => s.label.replace(/^Your\b/, "your")).join(" and ");
}

function steps(t: Template, toolName: string, inputs: ShowcaseItem[], brings: TemplateBrings | undefined) {
  const upload = brings
    ? [
        {
          name: `Add ${slotList(brings)}`,
          text:
            brings.as === "start"
              ? "Upload your photo and the video starts from it. Leave it empty to run the template as shown."
              : "Upload a picture for each slot or pick a ready-made character or product. Leave a slot empty and the template uses its own words for it.",
        },
      ]
    : inputs.length
    ? [
        {
          name: inputs.length > 1 ? "Upload your images" : "Upload your image",
          text:
            inputs.length > 1
              ? `The preview started from the ${inputs.length} images shown with it. Upload yours in the same order.`
              : "The preview started from the image shown with it. Upload your own in its place.",
        },
      ]
    : [];
  return [
    {
      name: "Open the template",
      text: brings
        ? `Use this template opens the ${inSentence(toolName)} tool with this model, prompt and settings filled in, plus a slot for ${slotList(brings)}.`
        : `Use this template opens the ${inSentence(toolName)} tool with this model, prompt and settings already filled in.`,
    },
    ...upload,
    {
      name: "Make it your own",
      text: "Change the subject, place or wording in the prompt. The tips below say which parts to keep.",
    },
    {
      name: "Check the price and generate",
      text: "The price in computational credits for your settings is shown before you start, and a failed run is refunded.",
    },
  ];
}

function PreviewMedia({ item, inputs, name }: { item: ShowcaseItem; inputs: ShowcaseItem[]; name: string }) {
  const media = showcaseMedia(item);
  return (
    <figure className="grid gap-4">
      <div data-media className={`group relative overflow-hidden rounded-media shadow-3 ring-1 ring-white/10 ${item.height > item.width ? "mx-auto w-full max-w-[24rem]" : ""}`}>
        <ExpandButton media={showcaseLightbox(item, `${name} template`)} className="absolute right-3 top-3 z-10 opacity-100" />
        {media.video ? (
          <LoopVideo src={media.video} poster={media.poster!} width={item.width} height={item.height} label={`${name} template preview`} eager soundSrc={item.sound ? media.video : undefined} />
        ) : null}
        {media.video && item.sound ? (
          <SoundButton label={`${name} template preview`} className="absolute bottom-3 right-3" />
        ) : null}
        {media.video ? null : (
          // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
          <img
            src={media.image}
            width={item.width}
            height={item.height}
            alt={`${name} template preview: ${item.title}`}
            fetchPriority="high"
            className="block h-auto w-full"
          />
        )}
      </div>
      <figcaption className={`flex flex-wrap items-end gap-4 ${item.height > item.width ? "mx-auto w-full max-w-[24rem]" : ""}`}>
        {inputs.map((input, i) => (
          <span key={input.id} className="grid w-24 gap-1.5 sm:w-28">
            {/* eslint-disable-next-line @next/next/no-img-element -- CDN media with known size */}
            <img
              src={showcaseStill(input)}
              width={input.width}
              height={input.height}
              alt={`Input: ${input.title}`}
              loading="lazy"
              className="block h-auto w-full rounded-control ring-1 ring-white/15"
            />
            <span className="text-[12px] text-white/50">{inputs.length > 1 ? `Input ${i + 1}` : input.kind === "video" ? "Input video" : "Input image"}</span>
          </span>
        ))}
        <span className="min-w-0 flex-1 text-[13px] text-white/55">Real result made in Vidy with {item.prompt ? "this exact prompt and these settings" : "these settings"}.</span>
      </figcaption>
    </figure>
  );
}

/** What the user uploads in place of the preview's inputs: "video", "image", "images" or "files". */
function uploadNoun(inputs: ShowcaseItem[]): string {
  const kinds = new Set(inputs.map((i) => i.kind));
  if (kinds.size > 1) return "files";
  const noun = inputs[0].kind === "video" ? "video" : "image";
  return inputs.length > 1 ? `${noun}s` : noun;
}

export default async function TemplatePage({ params }: Params) {
  const t = getTemplate((await params).slug);
  if (!t) notFound();
  const item = templatePreview(t);
  const inputs = templateInputs(t);
  const tool = getLiveTool(item.toolSlug)!;
  const category = getTemplateCategory(t.category)!;
  const categoryPath = `/templates/category/${category.id}`;
  const settings = templateSettings(t);
  const coins = await exampleCoins(item.toolId, item.model, templateRunValues(t));
  const brings = TEMPLATE_BRINGS[t.slug];
  const how = steps(t, tool.name, inputs, brings);
  const related = relatedTemplates(t, 8);
  const path = `/templates/${t.slug}`;

  const pageLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: `${t.name} template`,
    url: url(path),
    description: t.description,
    ...(item.prompt ? { text: item.prompt } : {}),
    keywords: t.uses.map((u) => TEMPLATE_USES[u]).join(", "),
    genre: category.name,
    isPartOf: {
      "@type": "CollectionPage",
      name: `${category.name} templates`,
      url: url(categoryPath),
    },
    associatedMedia: mediaObjectLd(item, `${t.name} template preview`),
  };

  return (
    <>
      <JsonLd id="template" data={pageLd} />
      <JsonLd id="template-howto" data={howToLd(`How to use the ${t.name.toLowerCase()} template`, t.description, how)} />

      <section aria-labelledby="template-heading" className="stage relative isolate overflow-hidden">
        <div aria-hidden="true" className="absolute -left-40 -top-48 -z-10 size-[34rem] rounded-full bg-signal/10 blur-3xl" />
        <div className="page grid gap-12 pb-20 pt-10 lg:grid-cols-[1fr_1.05fr] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-14 lg:gap-y-8">
          <div className="grid content-start gap-6">
            <div className="[&_a:hover]:text-white [&_nav]:text-white/50">
              <Breadcrumbs
                items={[
                  { name: "Home", path: "/" },
                  { name: "Templates", path: "/templates" },
                  { name: category.name, path: categoryPath },
                  { name: t.name, path },
                ]}
              />
            </div>
            <p className="eyebrow">
              <Link href={categoryPath} className="hover:text-white">
                {category.name}
              </Link>{" "}
              · {tool.name}
            </p>
            <h1 id="template-heading" className="h1 max-w-[16ch] text-balance text-white">
              {t.name} template
            </h1>
            <p className="lead max-w-[52ch]">{t.description}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button asChild size="xl" variant="signal">
                <Link href={templateHref(t)}>
                  Use this template <ArrowRight />
                </Link>
              </Button>
              <p className="text-sm text-white/60">
                {coins !== null ? (
                  <>
                    <span className="tabular font-medium text-white">{coins.toLocaleString("en-US")} computational credits</span> for this run
                  </>
                ) : (
                  "Price shown before you generate"
                )}
                {brings ? (
                  <span className="block text-white/45">Add {slotList(brings)} next, or run it as shown</span>
                ) : inputs.length ? (
                  <span className="block text-white/45">You upload your own {uploadNoun(inputs)} next</span>
                ) : null}
              </p>
            </div>
          </div>
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <PreviewMedia item={item} inputs={inputs} name={t.name} />
          </div>
          <div className="lg:col-start-1 lg:row-start-2">
            <section aria-labelledby="prompt-heading" className="grid gap-4 rounded-panel border border-white/10 bg-white/[0.04] p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 id="prompt-heading" className="font-mono text-[12px] uppercase tracking-[0.14em] text-white/50">
                  {item.prompt ? "Prompt" : "No prompt needed"}
                </h2>
                {item.prompt ? <CopyPrompt text={item.prompt} /> : null}
              </div>
              <p className="text-[15px] leading-relaxed text-white/85">{item.prompt || "This tool works from your file alone. Upload it, keep these settings and run."}</p>
              <dl className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
                {settings.map((s) => (
                  <div key={s.label} className="inline-flex items-baseline gap-1.5 rounded-full bg-white/[0.07] px-3 py-1 text-[13px]">
                    <dt className="text-white/50">{s.label}</dt>
                    <dd className="font-medium text-white">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      </section>

      <section aria-labelledby="how-heading" className="page grid gap-12 py-[var(--space-section)] lg:grid-cols-[1fr_1fr]">
        <div className="grid content-start gap-6">
          <h2 id="how-heading" className="h2">
            How to use this template
          </h2>
          <ol className="grid gap-6">
            {how.map((s, i) => (
              <li key={s.name} className="grid grid-cols-[3rem_1fr] gap-4 border-t border-line pt-5">
                <span className="display text-[2.6rem] leading-none text-ink-3">{i + 1}</span>
                <div className="grid gap-1">
                  <h3 className="text-lg font-semibold tracking-tight">{s.name}</h3>
                  <p className="leading-relaxed text-ink-2">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="grid content-start gap-6 lg:pt-1">
          <h2 className="h3">Tips to make it yours</h2>
          <ul className="grid gap-px overflow-hidden rounded-panel border border-line bg-line">
            {t.tips.map((tip) => (
              <li key={tip} className="bg-surface px-5 py-4 leading-relaxed text-ink-2">
                {tip}
              </li>
            ))}
          </ul>
          <Link
            href={`/tools/${tool.slug}`}
            className="group grid gap-1.5 rounded-panel border border-line bg-surface-2/60 p-5 transition-[border-color,box-shadow] hover:border-ink-3 hover:shadow-2"
          >
            <span className="flex items-center justify-between font-semibold">
              About the {inSentence(tool.name)} tool
              <ArrowUpRight className="size-4 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
            <span className="text-sm leading-relaxed text-ink-3">{tool.tagline}</span>
          </Link>
        </div>
      </section>

      {related.length ? (
        <section aria-labelledby="related-heading" className="border-t border-line">
          <div className="page grid gap-8 py-[var(--space-section)]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="related-heading" className="h2">
                More templates
              </h2>
              <Link href={categoryPath} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink">
                All {category.name.toLowerCase()} templates <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="columns-1 gap-6 sm:columns-2 lg:columns-4 [&>li]:mb-10 [&>li]:break-inside-avoid">
              {related.map((r) => (
                <li key={r.slug}>
                  <TemplateCard template={r} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </>
  );
}
