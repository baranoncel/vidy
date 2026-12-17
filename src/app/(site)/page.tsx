import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { showcaseItem, showcaseModelLabel, showcaseStill } from "@/content/showcase";
import { TEMPLATE_CATEGORIES } from "@/content/template-categories";
import { TEMPLATES, spreadAcrossCategories, templateInputs, templatePreview, templatesInCategory, type Template } from "@/content/templates";
import { liveToolsByCategory } from "@/content/tools";
import { PLAN_ORDER, PLANS, formatPrice } from "@/lib/plans";
import { STATIC_PAGES } from "@/lib/public-pages";
import { pageMetadata, softwareApplicationLd } from "@/lib/seo";
import { falToolPrices, falToolRawPrices, type ModelPrice, type RawModelPrice } from "@/lib/tool-prices";
import { PromptComposer, type ComposerMode } from "@/site/composer/PromptComposer";
import { ModelMark } from "@/ui/model-mark";
import { EditorShowcase } from "@/site/editor/EditorShowcase";
import { FaqList } from "@/site/FaqList";
import { VideoStudio } from "@/site/home/VideoStudio";
import { CategoryBento, type BentoCategory } from "@/site/home/CategoryBento";
import { CategoryTicker } from "@/site/home/CategoryTicker";
import { EffectsRail } from "@/site/home/EffectsRail";
import { HeroWall } from "@/site/home/HeroWall";
import { ShowcaseCard } from "@/site/showcase/ShowcaseCard";
import { showcaseLd } from "@/site/showcase/showcase-ld";
import { ToolTile } from "@/site/tools/ToolTile";

const PAGE = STATIC_PAGES.find((p) => p.path === "/")!;
export const metadata: Metadata = pageMetadata(PAGE);
export const revalidate = 3600;

const MODES: ComposerMode[] = [
  // Grok Imagine Lite (6 s, 720p, with sound) is the one video model a new
  // account's starter computational credits cover, so the first run works.
  { toolId: "text-to-video", slug: "text-to-video", label: "Video", defaultModel: "xai/grok-imagine-video/v1.5/lite/text-to-video", attach: { label: "Animate a photo", toolId: "image-to-video", slug: "image-to-video", defaultModel: "xai/grok-imagine-video/v1.5/lite/image-to-video" } },
  { toolId: "ai-image-generator", slug: "ai-image-generator", label: "Image", attach: { label: "Edit a photo", toolId: "ai-image-editor", slug: "ai-image-editor" } },
];

const SUGGESTIONS = [
  "A paper boat drifting down a rainy city gutter, macro, golden streetlight",
  "Slow orbit around a sneaker floating in a white studio, soft shadows",
  "A fox walking through fresh snow in a silent birch forest at dawn",
];

const EDIT_PAIRS = ["flux-edit-perfume-marble", "seedream-edit-bookshop-snow", "rmbg3-raincoat-cutout"];

const isVideo = (t: Template) => templatePreview(t).kind === "video";

/** Hero wall: video templates, one category at a time so the wall shows range. */
function heroTemplates(): Template[] {
  return spreadAcrossCategories(TEMPLATES.filter(isVideo), 18);
}

/** Photo-in effects: viral effects first, then transformations, that start from an image and play as video. */
function effectTemplates(): Template[] {
  return [...templatesInCategory("viral-effects"), ...templatesInCategory("transformations")].filter((t) => isVideo(t) && templateInputs(t).length).slice(0, 16);
}

/** Every category with templates, with a count; the bento takes the biggest, each led by a video if it has one. */
function categoryStats() {
  return TEMPLATE_CATEGORIES.map((c) => {
    const list = templatesInCategory(c.id);
    return { ...c, count: list.length, cover: list.find(isVideo) ?? list[0] };
  }).filter((c) => c.count);
}

function Hero({ prices, wall, videoModels, imageModels }: { prices: RawModelPrice[]; wall: Template[]; videoModels: number; imageModels: number }) {
  return (
    <section aria-labelledby="hero-heading" className="stage grain relative isolate overflow-hidden">
      <div aria-hidden="true" className="absolute -left-56 -top-64 -z-10 size-[44rem] rounded-full bg-signal/20 blur-[140px]" />
      <div aria-hidden="true" className="absolute -bottom-72 right-0 -z-10 size-[40rem] rounded-full bg-[#6d5dfc]/20 blur-[140px]" />
      <div className="page grid gap-12 pb-16 pt-6 sm:pt-12 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center lg:gap-12 lg:pb-14 lg:pt-10">
        <div className="@container grid min-w-0 grid-cols-[minmax(0,1fr)] content-center gap-5 sm:gap-8">
          <p className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-2 text-white/80">
              <span className="size-2 animate-pulse rounded-full bg-signal" aria-hidden="true" /> {TEMPLATES.length} templates
            </span>
            <span>{videoModels} video models</span>
            <span className="hidden sm:inline">{imageModels} image models</span>
          </p>
          <h1 id="hero-heading" className="display text-[clamp(2.4rem,13.5cqi,6.75rem)] text-white">
            Make
            <br />
            anything
            <br />
            <span className="text-signal">move.</span>
          </h1>
          {/* On phones the prompt box comes first, so Generate sits on the first screen. */}
          <p className="lead order-last max-w-[48ch] sm:order-none">
            Type the shot or start from one of {TEMPLATES.length} real results. Veo, Kling, Seedance, Wan, MiniMax and more in one studio, with the price in computational credits shown before you generate.
          </p>
          <PromptComposer modes={MODES} prices={prices} suggestions={SUGGESTIONS} className="w-full max-w-2xl text-left" />
        </div>
        <div className="h-[30rem] sm:h-[38rem] lg:h-[min(calc(100svh-10rem),46rem)] lg:min-h-[36rem]">
          <HeroWall templates={wall} columns={3} />
        </div>
      </div>
    </section>
  );
}

function PairRow({ ids, heading, text, id }: { ids: string[]; heading: string; text: string; id: string }) {
  return (
    <section aria-labelledby={id} className="page grid gap-10 py-[var(--space-section)]">
      <div className="grid max-w-2xl gap-3">
        <h2 id={id} className="h2">
          {heading}
        </h2>
        <p className="lead">{text}</p>
      </div>
      <ul className="grid gap-x-8 gap-y-12 md:grid-cols-2">
        {ids.map((resultId) => {
          const result = showcaseItem(resultId);
          const source = showcaseItem(result.from!);
          return (
            <li key={resultId} className="grid content-start gap-3">
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3">
                <figure className="grid gap-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- CDN media with known size */}
                  <img src={showcaseStill(source)} width={source.width} height={source.height} alt={`Before: ${source.title}`} loading="lazy" decoding="async" className="h-auto w-full rounded-panel" />
                  <figcaption className="eyebrow">Before</figcaption>
                </figure>
                <ShowcaseCard item={result} />
              </div>
              <p className="text-sm leading-relaxed text-ink-2">
                <span className="font-medium text-ink">{showcaseModelLabel(result)}.</span> {result.prompt || "Background removed automatically, no prompt needed."}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface ModelGroup {
  medium: string;
  href: string;
  models: ModelPrice[];
  methods: { label: string; href: string }[];
}

/** Each model once, in the order the first method lists it. */
function distinctModels(lists: ModelPrice[][]): ModelPrice[] {
  const seen = new Map<string, ModelPrice>();
  for (const p of lists.flat()) if (!seen.has(p.label.replace(/ Edit$/, ""))) seen.set(p.label.replace(/ Edit$/, ""), p);
  return [...seen.values()];
}

function Models({ groups }: { groups: ModelGroup[] }) {
  return (
    <section aria-labelledby="models-heading" className="border-y border-line bg-surface-2/50">
      <div className="page grid gap-12 py-[var(--space-section)]">
        <div className="grid max-w-3xl gap-3">
          <h2 id="models-heading" className="h2">
            The newest models, one balance
          </h2>
          <p className="lead">Pick the model that fits the shot instead of signing up for each one. Every price is shown in computational credits before you generate, and failed runs are refunded.</p>
        </div>
        {groups.map((g) => (
          <div key={g.medium} className="grid gap-6 border-t border-line pt-8 lg:grid-cols-[16rem_1fr] lg:gap-12">
            <div className="grid content-start gap-4">
              <p className="grid gap-1">
                <span className="tabular font-display text-[clamp(3.5rem,2.5rem+3vw,5.5rem)] font-extrabold leading-none tracking-tight">{g.models.length}</span>
                <Link href={g.href} className="eyebrow hover:text-ink">
                  {g.medium} models
                </Link>
              </p>
              <ul className="flex flex-wrap gap-2 lg:grid lg:gap-1.5">
                {g.methods.map((m) => (
                  <li key={m.href}>
                    <Link href={m.href} className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink">
                      {m.label}
                      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <ul className="flex flex-wrap content-start gap-2">
              {g.models.map((p) => (
                <li key={p.slug} title={p.note} className="flex items-center gap-2.5 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-4 text-[15px] font-semibold">
                  <ModelMark slug={p.slug} className="size-7 rounded-full ring-1 ring-line" />
                  {p.label.replace(/ Edit$/, "")}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function ToolIndex() {
  const groups = liveToolsByCategory();
  if (!groups.length) return null;
  const total = groups.reduce((n, g) => n + g.tools.length, 0);
  return (
    <section aria-labelledby="tools-heading" className="page grid gap-14 py-[var(--space-section)]">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="grid max-w-2xl gap-3">
          <p className="eyebrow">{total} tools</p>
          <h2 id="tools-heading" className="h2">
            Everything for video, in one place
          </h2>
          <p className="lead">Generate, edit, caption, convert and compress. The AI tools run on the newest models; the converters run free in your browser.</p>
        </div>
        <Link href="/tools" className="text-sm font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          See all tools
        </Link>
      </div>
      {groups.map(({ category, tools }) => (
        <div key={category.id} className="grid gap-6 border-t border-line pt-8 lg:grid-cols-[15rem_1fr] lg:gap-10">
          <div className="grid content-start gap-2">
            <h3 className="h3">{category.name}</h3>
            <p className="text-sm text-ink-3">{category.blurb}</p>
          </div>
          <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
            {tools.map((t) => (
              <li key={t.slug}>
                <ToolTile tool={t} compact />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Who each plan is for, without credit amounts (those live on the pricing page). */
const PLAN_FIT: Record<(typeof PLAN_ORDER)[number], string> = {
  free: "Starter computational credits to try every tool",
  starter: "For trying ideas every month",
  creator: "For regular video and image work",
  studio: "For heavy video generation",
};

function PlanStrip() {
  return (
    <section aria-labelledby="plans-heading" className="page">
      <div className="grid gap-8 rounded-feature border border-line bg-surface p-8 shadow-1 md:p-12 lg:grid-cols-[1fr_2fr] lg:items-center">
        <div className="grid gap-3">
          <h2 id="plans-heading" className="h3">
            Start free. Add a plan when you need more.
          </h2>
          <Link href="/pricing" className="text-sm font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Compare plans
          </Link>
        </div>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-4">
          {PLAN_ORDER.map((id) => {
            const p = PLANS[id];
            return (
              <div key={id} className="grid gap-1 bg-surface p-4">
                <dt className="text-sm text-ink-3">{p.name}</dt>
                <dd className="text-2xl font-semibold tracking-tight">
                  {formatPrice(p.priceUsdCents)}
                  {p.priceUsdCents > 0 ? <span className="text-sm font-normal text-ink-3"> /mo</span> : null}
                </dd>
                <dd className="text-[13px] text-ink-3">{PLAN_FIT[id]}</dd>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}

function faqItems() {
  return [
    {
      q: "What is Vidy?",
      a: "Vidy is an online AI studio for video and images. Generate clips and pictures with models such as Kling, Seedance, Veo and FLUX, edit a talking video by telling the AI editor what to change, and use free in-browser tools to convert, compress and trim video.",
    },
    {
      q: "What does the AI video editor do?",
      a: "Upload a video with speech and Vidy transcribes every word. Then ask for the edit in plain words: remove filler words and pauses, cut sentences, add word-timed captions, make a vertical Reel, add a hook title or zooms. Every AI turn can be undone, and the export renders to MP4 in your browser.",
    },
    {
      q: "How much does a generation cost?",
      a: "You pay in computational credits. Each model shows its price before you generate, and the price depends on the model, the length and the quality. If a run fails, the computational credits go back to your balance.",
    },
    {
      q: "Is Vidy free?",
      a: "Creating an account is free and comes with starter computational credits, enough to try the AI editor or make several images. The converters, compressor and other browser tools are free without an account. Paid plans add a monthly allowance of computational credits.",
    },
    {
      q: "Do I need to install anything?",
      a: "No. Vidy runs in a modern browser such as Chrome, Edge, Firefox or Safari, on a computer or a phone.",
    },
  ];
}

export default async function HomePage() {
  const [composerT2v, composerImg, t2v, i2v, f2v, r2v, img, imgEdit] = await Promise.all([
    falToolRawPrices("text-to-video"),
    falToolRawPrices("ai-image-generator"),
    falToolPrices("text-to-video"),
    falToolPrices("image-to-video"),
    falToolPrices("frames-to-video"),
    falToolPrices("reference-to-video"),
    falToolPrices("ai-image-generator"),
    falToolPrices("ai-image-editor"),
  ]);
  const modelGroups: ModelGroup[] = [
    {
      medium: "Video",
      href: "/tools/ai-video-generator",
      models: distinctModels([t2v, i2v, f2v, r2v]),
      methods: [
        { label: "Text to video", href: "/tools/text-to-video" },
        { label: "Image to video", href: "/tools/image-to-video" },
        { label: "First and last frame", href: "/tools/frames-to-video" },
        { label: "Reference to video", href: "/tools/reference-to-video" },
      ],
    },
    {
      medium: "Image",
      href: "/tools/ai-image-generator",
      models: distinctModels([img, imgEdit]),
      methods: [
        { label: "Create images", href: "/tools/ai-image-generator" },
        { label: "Edit images", href: "/tools/ai-image-editor" },
      ],
    },
  ].filter((g) => g.models.length);
  const offers = PLAN_ORDER.map((id) => ({ name: PLANS[id].name, priceUsd: PLANS[id].priceUsdCents / 100 }));
  const wall = heroTemplates();
  const categories = categoryStats();
  const bento: BentoCategory[] = [...categories].sort((x, y) => y.count - x.count).slice(0, 10);
  const effects = effectTemplates();
  const effectTotal = templatesInCategory("viral-effects").length + templatesInCategory("transformations").length;
  return (
    <>
      <JsonLd id="home-software" data={softwareApplicationLd(offers)} />
      <JsonLd id="home-gallery" data={showcaseLd(wall.map(templatePreview), "Made in Vidy", "/")} />
      <Hero prices={[...composerT2v, ...composerImg]} wall={wall} videoModels={modelGroups[0]?.models.length ?? 0} imageModels={modelGroups[1]?.models.length ?? 0} />
      <CategoryTicker categories={categories} />
      <EffectsRail templates={effects} total={effectTotal} />
      <CategoryBento categories={bento} total={TEMPLATES.length} />
      <VideoStudio />
      <EditorShowcase />
      <Models groups={modelGroups} />
      <PairRow
        id="edit-heading"
        ids={EDIT_PAIRS}
        heading="Change an image with words"
        text="Describe the change and keep everything else. Move a product to a new scene, change the season, or cut the subject out."
      />
      <ToolIndex />
      <PlanStrip />
      <FaqList id="home" items={faqItems()} />
    </>
  );
}
