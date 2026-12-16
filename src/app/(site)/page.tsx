import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { SHOWCASE, showcaseItem, showcaseMedia, showcaseModelLabel } from "@/content/showcase";
import { liveToolsByCategory } from "@/content/tools";
import { PLAN_ORDER, PLANS, formatPrice } from "@/lib/plans";
import { STATIC_PAGES } from "@/lib/public-pages";
import { pageMetadata, softwareApplicationLd } from "@/lib/seo";
import { falToolPrices, falToolRawPrices, type ModelPrice, type RawModelPrice } from "@/lib/tool-prices";
import { PromptComposer, type ComposerMode } from "@/site/composer/PromptComposer";
import { EditorShowcase } from "@/site/editor/EditorShowcase";
import { FaqList } from "@/site/FaqList";
import { LoopVideo } from "@/site/media/LoopVideo";
import { ShowcaseCard } from "@/site/showcase/ShowcaseCard";
import { showcaseLd } from "@/site/showcase/showcase-ld";
import { ToolTile } from "@/site/tools/ToolTile";
import { Button } from "@/ui/button";

const PAGE = STATIC_PAGES.find((p) => p.path === "/")!;
export const metadata: Metadata = pageMetadata(PAGE);
export const revalidate = 3600;

const MODES: ComposerMode[] = [
  { toolId: "text-to-video", slug: "text-to-video", label: "Video" },
  { toolId: "ai-image-generator", slug: "ai-image-generator", label: "Image" },
];

const SUGGESTIONS = [
  "A paper boat drifting down a rainy city gutter, macro, golden streetlight",
  "Slow orbit around a sneaker floating in a white studio, soft shadows",
  "A fox walking through fresh snow in a silent birch forest at dawn",
];

const HERO_CLIP = "kling4-neon-street";
const MOTION_PAIRS = ["kling4-perfume-push-in", "minimax-bookshop-rain", "grok-astronaut-walk", "seedance-raincoat-smile"];
const EDIT_PAIRS = ["flux-edit-perfume-marble", "seedream-edit-bookshop-snow", "rmbg3-raincoat-cutout"];

function Hero({ prices }: { prices: RawModelPrice[] }) {
  const clip = showcaseItem(HERO_CLIP);
  const media = showcaseMedia(clip);
  return (
    <section aria-labelledby="hero-heading" className="stage relative isolate overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <LoopVideo src={media.video!} poster={media.poster!} width={clip.width} height={clip.height} label="" eager className="h-full w-full opacity-55" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(10,10,11,0.35)_0%,rgba(10,10,11,0.85)_70%)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#0a0a0b]" />
      </div>
      <div className="page grid justify-items-center gap-8 pb-20 pt-20 text-center md:pb-28 md:pt-28">
        <p className="eyebrow">Veo 3.1 · Kling 4.5 · Seedance 2.5 · Wan 3.0 · PixVerse V7 · Nano Banana Pro</p>
        <h1 id="hero-heading" className="h1 max-w-[16ch] text-balance text-white">
          Make the video you <span className="accent-serif text-[1.08em] text-signal">picture</span>.
        </h1>
        <p className="lead max-w-[54ch] text-balance">
          Type the shot, pick from the newest AI video and image models and get the clip, with sound if you want it. Every price is shown in computational credits before you generate.
        </p>
        <PromptComposer modes={MODES} prices={prices} suggestions={SUGGESTIONS} className="w-full max-w-3xl text-left" />
        <p className="text-[13px] text-white/50">
          The clip behind this text was made in Vidy with Kling 4.0 from the prompt &ldquo;{clip.prompt.split(",")[0]}&rdquo;.
        </p>
      </div>
    </section>
  );
}

function Gallery() {
  // Videos only: the source images and edits appear in the before-and-after rows below.
  const items = SHOWCASE.filter((s) => s.id !== HERO_CLIP && s.kind === "video");
  return (
    <section aria-labelledby="gallery-heading" className="stage">
      <div className="page grid gap-10 pb-[var(--space-section)] pt-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="grid gap-3">
            <h2 id="gallery-heading" className="h2 text-white">
              Made in Vidy
            </h2>
            <p className="lead max-w-[52ch]">Every clip here came out of Vidy&apos;s own tools, sound included. Hover one to read its prompt, then run it yourself.</p>
          </div>
          <Button asChild variant="signal" size="lg">
            <Link href="/tools/text-to-video">
              Open text to video <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4 [&>*]:break-inside-avoid">
          {items.map((item) => (
            <ShowcaseCard key={item.id} item={item} />
          ))}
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
          const sourceMedia = showcaseMedia(source);
          return (
            <li key={resultId} className="grid content-start gap-3">
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3">
                <figure className="grid gap-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- CDN media with known size */}
                  <img src={sourceMedia.thumb} width={source.width} height={source.height} alt={`Before: ${source.title}`} loading="lazy" decoding="async" className="h-auto w-full rounded-panel" />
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
                <li key={p.slug} title={p.note} className="rounded-full border border-line bg-surface px-4 py-2 text-[15px] font-semibold">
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
  free: "Starter credits to try every tool",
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
  return (
    <>
      <JsonLd id="home-software" data={softwareApplicationLd(offers)} />
      <JsonLd id="home-gallery" data={showcaseLd(SHOWCASE.filter((s) => s.id === HERO_CLIP || s.kind === "video"), "Made in Vidy", "/")} />
      <Hero prices={[...composerT2v, ...composerImg]} />
      <EditorShowcase />
      <Gallery />
      <PairRow
        id="motion-heading"
        ids={MOTION_PAIRS}
        heading="Bring a still image to life"
        text="Start from your own picture so the product, face or scene stays exactly as it is. Each clip below was animated from the image beside it."
      />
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
