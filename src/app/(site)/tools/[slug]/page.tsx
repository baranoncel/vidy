import type { Metadata } from "next";
import { SoundButton } from "@/site/media/SoundButton";
import { ExpandButton } from "@/ui/lightbox";
import { showcaseLightbox } from "@/ui/lightbox-attrs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { showcaseItem, showcaseMedia, showcaseStill, toolExamples, type ShowcaseItem } from "@/content/showcase";
import { spreadAcrossCategories, templatesForTool } from "@/content/templates";
import { LIVE_TOOLS, TOOL_CATEGORIES, getLiveTool, relatedLiveTools, type ToolPage } from "@/content/tools";
import { howToLd, pageMetadata, planOffersLd, url } from "@/lib/seo";
import { falToolPrices, falToolRawPrices } from "@/lib/tool-prices";
import { getFalTool } from "@/lib/tools/fal-tools";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { EditorBeforeAfter } from "@/site/editor/EditorShowcase";
import { CoverHero, heroCoverFor } from "@/site/tools/CoverHero";
import { ToolTile } from "@/site/tools/ToolTile";
import { BrowserTool } from "@/site/browser-tools/BrowserTool";
import { PromptBuilder } from "@/site/builders/PromptBuilder";
import { BUILDER_PRESETS } from "@/site/builders/presets";
import { PromptComposer } from "@/site/composer/PromptComposer";
import { FaqList } from "@/site/FaqList";
import { LoopVideo } from "@/site/media/LoopVideo";
import { ShowcaseCard } from "@/site/showcase/ShowcaseCard";
import { TemplateCard } from "@/site/templates/TemplateCard";
import { showcaseLd } from "@/site/showcase/showcase-ld";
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
  const cover = toolExamples(tool.runner, tool.slug)[0];
  const media = cover ? showcaseMedia(cover) : null;
  const hero = media ? null : heroCoverFor(tool)?.main;
  const ogImage = media ? (media.poster ?? media.image) : hero ? (hero.poster ?? hero.src) : undefined;
  return pageMetadata({ path: `/tools/${tool.slug}`, title: tool.title, description: tool.description, ogImage });
}

/** Tool name inside a sentence: "Video to GIF" -> "video to GIF". Acronyms and brand casing stay as written. */
function inSentence(name: string): string {
  return /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
}

/** Tools whose models all take a prompt get the prompt bar; upload-only tools get a button. */
function promptTool(tool: ToolPage): string | null {
  if (tool.runner.kind !== "fal") return null;
  const fal = getFalTool(tool.runner.toolId);
  return fal && fal.models.every((m) => m.fields.some((f) => f.kind === "prompt")) ? tool.runner.toolId : null;
}

function HeroMedia({ item }: { item: ShowcaseItem }) {
  const media = showcaseMedia(item);
  const source = item.from ? showcaseItem(item.from) : null;
  return (
    <figure>
      {/* The "before" inset is pinned to the media, not the figure, so it never covers the caption. */}
      <div className="relative">
        <div data-media className="group relative overflow-hidden rounded-media shadow-3 ring-1 ring-white/10">
          {media.video && item.sound ? <SoundButton label={item.title} className="absolute bottom-3 right-3" /> : null}
          <ExpandButton media={showcaseLightbox(item)} className="absolute right-3 top-3 z-10 opacity-100" />
          {media.video ? (
            <LoopVideo src={media.video} poster={media.poster!} width={item.width} height={item.height} label={item.title} eager soundSrc={item.sound ? media.video : undefined} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
            <img src={media.image} width={item.width} height={item.height} alt={item.title} fetchPriority="high" className={item.toolId === "background-remover" ? "checkerboard block h-auto w-full" : "block h-auto w-full"} />
          )}
        </div>
        {item.fromCopy ? (
          // The real input: a degraded copy of the source, so the before shows what the tool fixed.
          // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
          <img src={item.fromCopy.still} width={item.fromCopy.width} height={item.fromCopy.height} alt={`Before: the low-quality copy that went in`} className="absolute -bottom-5 -left-5 w-1/3 rounded-panel shadow-3 ring-4 ring-[#0a0a0b]" />
        ) : source ? (
          // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
          <img src={showcaseStill(source)} width={source.width} height={source.height} alt={`Before: ${source.title}`} className="absolute -bottom-5 -left-5 w-1/3 rounded-panel shadow-3 ring-4 ring-[#0a0a0b]" />
        ) : null}
      </div>
      <figcaption className="mt-9 text-[13px] text-white/55">
        Made in Vidy{item.prompt ? <>: &ldquo;{item.prompt}&rdquo;</> : "."}
      </figcaption>
    </figure>
  );
}

export default async function ToolPageView({ params }: Params) {
  const tool = getLiveTool((await params).slug);
  if (!tool) notFound();
  const category = TOOL_CATEGORIES.find((c) => c.id === tool.category)!;
  const falId = tool.runner.kind === "fal" ? tool.runner.toolId : null;
  const [prices, rawPrices] = falId ? await Promise.all([falToolPrices(falId), falToolRawPrices(falId)]) : [[], []];
  const examples = toolExamples(tool.runner, tool.slug);
  const heroCover = examples[0] ? null : heroCoverFor(tool);
  const templates = falId ? templatesForTool(falId) : [];
  const composerTool = promptTool(tool);
  const methods = (tool.methods ?? []).map((slug) => getLiveTool(slug)).filter((m): m is ToolPage => Boolean(m));
  const related = relatedLiveTools(tool).filter((r) => !tool.methods?.includes(r.slug));
  const href = appHrefFor(tool);
  const path = `/tools/${tool.slug}`;
  const browserOp = tool.runner.kind === "browser" ? tool.runner.op : null;
  const builder = tool.runner.kind === "builder" ? tool.runner.preset : null;

  const appLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `Vidy ${tool.name}`,
    url: url(path),
    description: tool.description,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web browser",
    // Only browser tools are free outright; every other tool's runs cost computational credits, bought with a plan.
    ...(browserOp
      ? {
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free, no sign-up. Runs in the browser; files are not uploaded." },
          browserRequirements: "Requires a browser with WebCodecs: current Chrome, Edge, Firefox or Safari",
        }
      : { offers: planOffersLd() }),
  };

  return (
    <>
      <JsonLd id="tool-app" data={appLd} />
      <JsonLd id="tool-howto" data={howToLd(`How to use ${inSentence(tool.name)}`, tool.tagline, tool.steps)} />
      {examples.length ? <JsonLd id="tool-examples" data={showcaseLd(examples, `${tool.name} examples`, path)} /> : null}

      <section aria-labelledby="tool-heading" className="stage relative isolate overflow-hidden">
        <div aria-hidden="true" className="absolute -right-40 -top-40 -z-10 size-[36rem] rounded-full bg-signal/10 blur-3xl" />
        <div className={`page grid gap-10 pb-20 pt-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14 ${builder ? "lg:items-start" : "lg:items-center"}`}>
          <div className="grid content-start gap-6">
            <div className="[&_a:hover]:text-white [&_nav]:text-white/50">
              <Breadcrumbs
                items={[
                  { name: "Home", path: "/" },
                  { name: "Features", path: "/tools" },
                  { name: tool.name, path },
                ]}
              />
            </div>
            <p className="eyebrow">{category.name}</p>
            <h1 id="tool-heading" className="h1 max-w-[18ch] text-balance text-white">
              {tool.h1}
            </h1>
            <p className="lead max-w-[52ch]">{tool.tagline}</p>
            {browserOp ? (
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/70">
                {["Free", "No sign-up", "Nothing uploaded", "No watermark"].map((label) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
                    {label}
                  </li>
                ))}
              </ul>
            ) : builder ? (
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/70">
                {BUILDER_PRESETS[builder].badges.map((label) => (
                  <li key={label} className="flex items-center gap-2">
                    <span className="size-1.5 rounded-full bg-signal" aria-hidden="true" />
                    {label}
                  </li>
                ))}
              </ul>
            ) : composerTool ? (
              <PromptComposer modes={[{ toolId: composerTool, slug: tool.slug, label: tool.name }]} prices={rawPrices} />
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="xl" variant="signal">
                  <Link href={href}>
                    Open {inSentence(tool.name)} <ArrowRight />
                  </Link>
                </Button>
                <span className="text-sm text-white/55">Free account, 500 computational credits to start</span>
              </div>
            )}
          </div>
          {browserOp ? <BrowserTool op={browserOp} /> : null}
          {tool.runner.kind === "agent-edit" ? <EditorBeforeAfter /> : null}
          {builder ? <PromptBuilder preset={builder} /> : null}
          {builder && examples.length ? (
            <section aria-label="Characters made with this builder" className="grid gap-3 lg:col-span-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/50">Made with the builder</p>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {examples.map((e) => (
                  <li key={e.id}>
                    <Link href={`/templates/${e.id.replace(/^t-/, "")}`} className="group block overflow-hidden rounded-panel ring-1 ring-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element -- CDN media with known size */}
                      <img
                        src={showcaseMedia(e).thumb}
                        width={e.width}
                        height={e.height}
                        alt={e.title}
                        loading="lazy"
                        className="aspect-[4/5] h-auto w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {!browserOp && !builder && examples[0] ? <HeroMedia item={examples.find((e) => e.kind === "video") ?? examples[examples.length - 1]} /> : null}
          {!browserOp && !builder && !examples[0] && tool.runner.kind !== "agent-edit" && heroCover ? <CoverHero cover={heroCover} /> : null}
        </div>
      </section>

      {methods.length ? (
        <section aria-labelledby="methods-heading" className="page grid gap-8 pt-[var(--space-section)]">
          <div className="grid gap-3">
            <p className="eyebrow">{methods.length} ways to start</p>
            <h2 id="methods-heading" className="h2 max-w-[22ch]">
              Start from a prompt, a picture, two frames or a reference
            </h2>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {methods.map((m) => (
              <li key={m.slug}>
                <ToolTile tool={m} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {examples.length > 1 ? (
        <section aria-labelledby="examples-heading" className="page grid gap-8 py-[var(--space-section)]">
          <div className="grid max-w-2xl gap-3">
            <h2 id="examples-heading" className="h2">
              Examples made with {inSentence(tool.name)}
            </h2>
            <p className="lead">Real results with the exact prompt and model that made them. Use a prompt to open the tool with the same settings.</p>
          </div>
          <div className="columns-1 gap-6 sm:columns-2 lg:columns-3 [&>*]:mb-8 [&>*]:break-inside-avoid">
            {examples.map((item) => (
              <ShowcaseCard key={item.id} item={item} captioned />
            ))}
          </div>
        </section>
      ) : null}

      {templates.length ? (
        <section aria-labelledby="templates-heading" className="stage">
          <div className="page grid gap-8 py-[var(--space-section)]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="grid max-w-2xl gap-3">
                <h2 id="templates-heading" className="h2 text-white">
                  {tool.name} templates
                </h2>
                <p className="lead">Ready-made prompts and settings with the result they made. Open one and change only what you need.</p>
              </div>
              <Link href="/templates" className="inline-flex items-center gap-1.5 text-sm font-medium text-white/70 hover:text-white">
                All templates <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="columns-1 gap-6 sm:columns-2 lg:columns-3 [&>li]:mb-10 [&>li]:break-inside-avoid">
              {spreadAcrossCategories(templates, 6).map((t) => (
                <li key={t.slug}>
                  <TemplateCard template={t} tone="dark" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="about-heading" className="border-y border-line bg-surface-2/50">
        <div className="page grid gap-12 py-[var(--space-section)] lg:grid-cols-[1fr_1fr]">
          <div className="grid content-start gap-5">
            <h2 id="about-heading" className="h2">
              What is {inSentence(tool.name)}?
            </h2>
            <div className="grid gap-4 text-[17px] leading-relaxed text-ink-2">
              {tool.intro.map((p) => (
                <p key={p.slice(0, 32)}>{p}</p>
              ))}
            </div>
          </div>
          <div className="grid content-start gap-5">
            <h2 className="h3">How to use {inSentence(tool.name)}</h2>
            <ol className="grid gap-6">
              {tool.steps.map((s, i) => (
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
        </div>
      </section>

      {prices.length ? (
        <section aria-labelledby="models-heading" className="page grid gap-8 py-[var(--space-section)] lg:grid-cols-[1fr_2fr] [&>*]:min-w-0">
          <div className="grid content-start gap-3">
            <h2 id="models-heading" className="h2">
              Models and prices
            </h2>
            <p className="lead">1 computational credit is $0.001. The exact price for your settings is shown before you generate, and failed runs are refunded.</p>
          </div>
          <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
            {prices.map((p) => (
              <li key={p.slug} className="grid gap-1 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:gap-6">
                <div className="grid content-start gap-1">
                  <h3 className="font-semibold">{p.label}</h3>
                  <p className="text-[14px] text-ink-3">{p.note}</p>
                </div>
                <p className="grid content-start gap-0.5 text-sm sm:text-right">
                  <span className="tabular font-semibold">{p.coins.toLocaleString("en-US")}</span>
                  <span className="text-[12.5px] text-ink-3">computational credits {p.basis}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="highlights-heading" className={prices.length ? "border-t border-line" : ""}>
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

      {tool.useCases?.length ? (
        <section aria-labelledby="uses-heading" className="stage">
          <div className="page grid gap-10 py-[var(--space-section)] lg:grid-cols-[1fr_2fr]">
            <h2 id="uses-heading" className="h2 text-white">
              What people make with it
            </h2>
            <ul className="grid gap-px overflow-hidden rounded-panel bg-white/10 sm:grid-cols-2">
              {tool.useCases.map((u) => (
                <li key={u.title} className="grid content-start gap-1.5 bg-[#0a0a0b] p-6">
                  <h3 className="font-semibold text-white">{u.title}</h3>
                  <p className="text-[15px] leading-relaxed text-white/65">{u.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <FaqList id={`tool-${tool.slug}`} items={tool.faq} />

      {related.length ? (
        <section aria-labelledby="related-heading" className="page pb-[var(--space-section)]">
          <h2 id="related-heading" className="h3 mb-6">
            Related tools
          </h2>
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => (
              <li key={r.slug}>
                <ToolTile tool={r} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
