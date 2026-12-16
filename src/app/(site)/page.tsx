import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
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
        <p className="eyebrow">Kling 4.0 · Seedance 2.5 · MiniMax H3 · Grok Imagine 1.5 · FLUX 3.1 · Veo 3.1</p>
        <h1 id="hero-heading" className="h1 max-w-[16ch] text-balance text-white">
          Make the video you <span className="accent-serif text-[1.08em] text-signal">picture</span>.
        </h1>
        <p className="lead max-w-[54ch] text-balance">
          Type the shot, pick one of six AI video models and get the clip, with sound if you want it. Every price is shown in computational credits before you generate.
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

function Models({ rows }: { rows: { tool: string; href: string; prices: ModelPrice[] }[] }) {
  return (
    <section aria-labelledby="models-heading" className="border-y border-line bg-surface-2/50">
      <div className="page grid gap-10 py-[var(--space-section)] lg:grid-cols-[1fr_2fr] [&>*]:min-w-0">
        <div className="grid content-start gap-3">
          <h2 id="models-heading" className="h2">
            Every model, one balance
          </h2>
          <p className="lead">
            Prices come from each model&apos;s published rate, for its default length and quality. Longer or sharper clips cost more, and you see the exact number before you generate.
          </p>
        </div>
        <div className="grid gap-8">
          {rows.map((r) => (
            <div key={r.tool} className="grid gap-2">
              <h3 className="eyebrow">
                <Link href={r.href} className="hover:text-ink">
                  {r.tool}
                </Link>
              </h3>
              <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
                {r.prices.map((p) => (
                  <li key={p.slug} className="grid gap-1 px-4 py-3 sm:grid-cols-[11rem_1fr_auto] sm:items-baseline sm:gap-4">
                    <span className="font-medium">{p.label}</span>
                    <span className="text-[13px] text-ink-3">{p.note}</span>
                    <span className="tabular text-sm sm:whitespace-nowrap">
                      {p.coins.toLocaleString("en-US")} computational credits <span className="text-ink-3">{p.basis}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ToolIndex() {
  const groups = liveToolsByCategory();
  if (!groups.length) return null;
  return (
    <section aria-labelledby="tools-heading" className="page grid gap-10 py-[var(--space-section)]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="tools-heading" className="h2">
          Every tool
        </h2>
        <Link href="/tools" className="text-sm font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          See all tools
        </Link>
      </div>
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map(({ category, tools }) => (
          <div key={category.id} className="grid content-start gap-3">
            <h3 className="font-semibold">{category.name}</h3>
            <ul className="grid gap-1 border-t border-line pt-3">
              {tools.map((t) => (
                <li key={t.slug}>
                  <Link href={`/tools/${t.slug}`} className="group flex items-center justify-between py-1.5 text-[15px] text-ink-2 hover:text-ink">
                    {t.name}
                    <ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function PlanStrip() {
  return (
    <section aria-labelledby="plans-heading" className="page">
      <div className="grid gap-8 rounded-feature border border-line bg-surface p-8 shadow-1 md:p-12 lg:grid-cols-[1fr_2fr] lg:items-center">
        <div className="grid gap-3">
          <h2 id="plans-heading" className="h3">
            Start with 500 free computational credits. Add a plan when you need more.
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
                <dd className="text-[13px] text-ink-3">{p.monthlyCoins ? `${p.monthlyCoins.toLocaleString("en-US")} computational credits a month` : "500 computational credits to start"}</dd>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}

function faqItems(img: ModelPrice[], t2v: ModelPrice[]) {
  const flux = img.find((p) => p.slug === "blackforestlabs/flux-3.1/text-to-image")?.coins;
  const kling = t2v.find((p) => p.slug === "kling/v4/text-to-video")?.coins;
  const examples = [flux ? `a 1K image with FLUX 3.1 is ${flux.toLocaleString("en-US")} computational credits` : "", kling ? `a 5 second 1080p Kling 4.0 clip is ${kling.toLocaleString("en-US")} computational credits` : ""].filter(Boolean);
  return [
    {
      q: "What is Vidy?",
      a: "Vidy is an online AI studio for video and images. You describe a shot or upload a picture, pick a model such as Kling 4.0, Seedance 2.5 or FLUX 3.1, and get an MP4 or image you can download. It also removes backgrounds and turns speech into text and subtitle files.",
    },
    {
      q: "Which AI models can I use?",
      a: "For video: Kling 4.0, Seedance 2.5, MiniMax H3, Grok Imagine 1.5, FLUX 3.1 Video and Google Veo 3.1 Fast. For images: FLUX 3.1, Seedream 5.5 and Nano Banana, plus FLUX 3.1 Edit, Seedream 5.5 Edit and Nano Banana Edit for changing an image you upload.",
    },
    {
      q: "How much does a generation cost?",
      a: `You pay in computational credits, and 1 computational credit is $0.001. Each model shows its price before you generate${examples.length ? `: ${examples.join(" and ")}` : ""}. If a run fails, the computational credits go back to your balance.`,
    },
    {
      q: "Is Vidy free?",
      a: "Creating an account is free and comes with 500 computational credits, enough for several images or a short low-resolution clip. Plans start at $9 a month and add a monthly allowance of computational credits.",
    },
    {
      q: "Do I need to install anything?",
      a: "No. Vidy runs in a modern browser such as Chrome, Edge, Firefox or Safari, on a computer or a phone.",
    },
  ];
}

export default async function HomePage() {
  const [composerT2v, composerImg, t2v, i2v, img] = await Promise.all([
    falToolRawPrices("text-to-video"),
    falToolRawPrices("ai-image-generator"),
    falToolPrices("text-to-video"),
    falToolPrices("image-to-video"),
    falToolPrices("ai-image-generator"),
  ]);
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
      <Models
        rows={[
          { tool: "Text to video", href: "/tools/text-to-video", prices: t2v },
          { tool: "Image to video", href: "/tools/image-to-video", prices: i2v },
          { tool: "Image generation", href: "/tools/ai-image-generator", prices: img },
        ].filter((r) => r.prices.length)}
      />
      <PairRow
        id="edit-heading"
        ids={EDIT_PAIRS}
        heading="Change an image with words"
        text="Describe the change and keep everything else. Move a product to a new scene, change the season, or cut the subject out."
      />
      <ToolIndex />
      <PlanStrip />
      <FaqList id="home" items={faqItems(img, t2v)} />
    </>
  );
}
