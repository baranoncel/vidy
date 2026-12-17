import type { Metadata } from "next";
import { SoundButton } from "@/site/media/SoundButton";
import { ExpandButton } from "@/ui/lightbox";
import { showcaseLightbox } from "@/ui/lightbox-attrs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { composerMember, getModelPage, modelDescription, modelPages, modelTitle, relatedModels, type ModelPage } from "@/content/models";
import { showcaseMedia, type ShowcaseItem } from "@/content/showcase";
import { getLiveTool } from "@/content/tools";
import { howToLd, pageMetadata, url } from "@/lib/seo";
import { falToolRawPrices } from "@/lib/tool-prices";
import { generatorPath } from "@/lib/tools/generator";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { defaultRunCoins } from "@/site/composer/model-facts";
import { PromptComposer } from "@/site/composer/PromptComposer";
import { FaqList } from "@/site/FaqList";
import { LoopVideo } from "@/site/media/LoopVideo";
import { ShowcaseCard } from "@/site/showcase/ShowcaseCard";
import { showcaseLd } from "@/site/showcase/showcase-ld";
import { Button } from "@/ui/button";
import { ModelMark } from "@/ui/model-mark";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return modelPages().map((m) => ({ slug: m.slug }));
}

type Params = { params: Promise<{ slug: string }> };

const noun = (m: ModelPage): string => (m.kind === "video" ? "video" : "image");

/** "a prompt, a start frame, an end frame or up to 10 reference images" */
function inputsSentence(m: ModelPage): string {
  const words = m.inputs.map((i) => (i === "Prompt" ? "a prompt" : i.startsWith("Up to") ? i[0].toLowerCase() + i.slice(1) : `a ${i.toLowerCase()}`));
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} or ${words[words.length - 1]}` : words[0];
}

function lead(m: ModelPage): string {
  const limits = [m.maxResolution ? `up to ${m.maxResolution}` : null, m.kind === "video" && m.maxSeconds ? `clips up to ${m.maxSeconds} seconds` : null].filter(Boolean).join(", ");
  return `${m.label} by ${m.maker} makes ${m.kind === "video" ? "videos" : "images"} from ${inputsSentence(m)}${limits ? `, ${limits}` : ""}${m.sound ? ", with sound" : ""}. Run it in Vidy and see the price before you generate.`;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const m = getModelPage((await params).slug);
  if (!m) return {};
  const cover = m.examples[0];
  const media = cover ? showcaseMedia(cover) : null;
  return pageMetadata({
    path: `/models/${m.slug}`,
    title: modelTitle(m),
    description: modelDescription(m),
    ogImage: media ? (media.poster ?? media.image) : undefined,
  });
}

function Hero({ item }: { item: ShowcaseItem }) {
  const media = showcaseMedia(item);
  return (
    <figure data-media className="group relative overflow-hidden rounded-media shadow-3 ring-1 ring-white/10">
      {media.video && item.sound ? <SoundButton label={item.title} className="absolute bottom-3 right-3" /> : null}
      <ExpandButton media={showcaseLightbox(item)} className="absolute right-3 top-3 z-10 opacity-100" />
      {media.video ? (
        <LoopVideo src={media.video} poster={media.poster!} width={item.width} height={item.height} label={item.title} eager soundSrc={item.sound ? media.video : undefined} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
        <img src={media.image} width={item.width} height={item.height} alt={item.title} fetchPriority="high" className="block h-auto w-full" />
      )}
    </figure>
  );
}

export default async function ModelPageView({ params }: Params) {
  const m = getModelPage((await params).slug);
  if (!m) notFound();
  const path = `/models/${m.slug}`;
  const member = composerMember(m);
  const tools = [...new Set(m.family.members.map((x) => x.toolId))];
  const prices = (await Promise.all(tools.map((id) => falToolRawPrices(id)))).flat();
  const coins = m.family.members.map((x) => defaultRunCoins(x.model, prices)).filter((c): c is number => c !== null);
  const fromCoins = coins.length ? Math.min(...coins) : null;
  const memberPrices = prices.filter((p) => p.slug === member.model.slug);
  const prompted = member.model.fields.some((f) => f.kind === "prompt" && f.required) && member.mode === "text";
  const appHref = `${generatorPath(member.toolId)}?model=${encodeURIComponent(member.model.slug)}`;
  const toolPage = getLiveTool(member.toolId === "ai-image-generator" ? "ai-image-generator" : "ai-video-generator");
  const hero = m.examples.find((e) => e.kind === m.kind) ?? m.examples[0];
  const gallery = m.examples.slice(0, 12);
  const related = relatedModels(m);

  const specs: { label: string; value: string }[] = [
    { label: "Made by", value: m.maker },
    { label: "Inputs", value: m.inputs.join(", ") },
    ...(m.maxResolution ? [{ label: "Top quality", value: m.maxResolution }] : []),
    ...(m.kind === "video" && m.maxSeconds ? [{ label: "Longest clip", value: `${m.maxSeconds} seconds` }] : []),
    ...(m.sound ? [{ label: "Sound", value: "Generated with the video" }] : []),
    ...(fromCoins !== null ? [{ label: "Price", value: `From ${fromCoins.toLocaleString("en-US")} computational credits a run` }] : []),
  ];

  const steps = [
    { name: `Open ${m.label}`, text: `Write your prompt here or open the ${noun(m)} generator with ${m.label} already chosen.` },
    ...(m.inputs.length > 1 ? [{ name: "Add your pictures", text: `Add ${inputsSentence(m).replace(/^a prompt, |^a prompt or /, "")} if you want. Vidy picks the matching ${m.label} mode for what you add.` }] : []),
    { name: "Pick the settings", text: m.kind === "video" ? "Choose the length, shape and quality. The price updates as you change them." : "Choose the shape and quality. The price updates as you change them." },
    { name: "Generate", text: "The price in computational credits shows before you start, and a failed run is refunded automatically." },
  ];

  const faq = [
    { q: `What can ${m.label} take as input in Vidy?`, a: `${m.label} works from ${inputsSentence(m)}. Add the inputs in the generator and Vidy sends your run to the ${m.label} mode that fits them.` },
    ...(fromCoins !== null
      ? [{ q: `How much does ${m.label} cost?`, a: `A run starts at ${fromCoins.toLocaleString("en-US")} computational credits at the lowest settings. Longer, larger runs cost more, and the generator shows the exact price before you start. A free account comes with 500 computational credits.` }]
      : []),
    ...(m.sound ? [{ q: `Does ${m.label} make sound?`, a: `Yes. ${m.label} generates sound with the video. Where the model has a sound switch, you can turn it off before you generate.` }] : []),
    ...(m.inputs.some((i) => i.startsWith("Up to"))
      ? [{ q: `Can I use my own characters and products with ${m.label}?`, a: `Yes. Add your pictures, or pick a ready-made character or product from the library, and name them in the prompt with @names such as @product. Vidy turns each name into the reference ${m.label} expects.` }]
      : []),
    { q: `Where do my ${m.label} results go?`, a: `Every finished ${noun(m)} is saved to your Vidy library, where you can open and download the full file.` },
  ];

  const appLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `${m.label} in Vidy`,
    url: url(path),
    description: lead(m),
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web browser",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free account with 500 starter computational credits" },
    creator: { "@type": "Organization", name: m.maker },
  };

  return (
    <>
      <JsonLd id="model-app" data={appLd} />
      <JsonLd id="model-howto" data={howToLd(`How to use ${m.label}`, lead(m), steps)} />
      {gallery.length ? <JsonLd id="model-examples" data={showcaseLd(gallery, `Made with ${m.label}`, path)} /> : null}

      <section aria-labelledby="model-heading" className="stage relative isolate overflow-hidden">
        <div aria-hidden="true" className="absolute -right-40 -top-40 -z-10 size-[36rem] rounded-full bg-signal/10 blur-3xl" />
        <div className="page grid gap-10 pb-20 pt-10 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-14">
          <div className="grid content-start gap-6">
            <div className="[&_a:hover]:text-white [&_nav]:text-white/50">
              <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Models", path: "/models" }, { name: m.label, path }]} />
            </div>
            <p className="eyebrow flex items-center gap-2.5">
              <ModelMark slug={m.family.id} className="size-7" />
              {m.kind === "video" ? "Video model" : "Image model"} by {m.maker}
            </p>
            <h1 id="model-heading" className="h1 max-w-[16ch] text-balance text-white">
              {m.label} AI {noun(m)} generator
            </h1>
            <p className="lead max-w-[54ch]">{lead(m)}</p>
            {prompted && memberPrices.length ? (
              <PromptComposer modes={[{ toolId: member.toolId, slug: toolPage?.slug ?? member.toolId, label: m.kind === "video" ? "Video" : "Image" }]} prices={memberPrices} initialModel={member.model.slug} />
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="xl" variant="signal">
                  <Link href={appHref}>
                    Try {m.label} <ArrowRight />
                  </Link>
                </Button>
                <span className="text-sm text-white/55">Free account, 500 computational credits to start</span>
              </div>
            )}
          </div>
          {hero ? <Hero item={hero} /> : null}
        </div>
      </section>

      <section aria-labelledby="specs-heading" className="page grid gap-10 pt-[var(--space-section)] lg:grid-cols-[1fr_1.4fr]">
        <div className="grid content-start gap-3">
          <h2 id="specs-heading" className="h2">
            What {m.label} does
          </h2>
          <ul className="grid gap-2 text-ink-2">
            {m.notes.map((n) => (
              <li key={n} className="leading-relaxed">
                {n}
              </li>
            ))}
          </ul>
        </div>
        <dl className="grid gap-px overflow-hidden rounded-feature border border-line bg-line sm:grid-cols-2">
          {specs.map((s) => (
            <div key={s.label} className="grid gap-1 bg-surface p-5">
              <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-3">{s.label}</dt>
              <dd className="text-lg font-semibold tracking-tight">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {gallery.length ? (
        <section aria-labelledby="gallery-heading" className="page grid gap-6 pt-[var(--space-section)]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="gallery-heading" className="h2">
              Made with {m.label}
            </h2>
            <p className="text-sm text-ink-3">Real runs from Vidy, with the prompt that made each one.</p>
          </div>
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4 [&>*]:break-inside-avoid">
            {gallery.map((item) => (
              <ShowcaseCard key={item.id} item={item} captioned />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="how-heading" className="page grid gap-8 pt-[var(--space-section)]">
        <h2 id="how-heading" className="h2">
          How to use {m.label}
        </h2>
        <ol className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.name} className="grid content-start gap-2 border-t border-line pt-5">
              <span className="display text-[2.6rem] leading-none text-ink-3">{i + 1}</span>
              <h3 className="text-lg font-semibold tracking-tight">{s.name}</h3>
              <p className="leading-relaxed text-ink-2">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <FaqList id="model-faq" items={faq} heading={`${m.label} questions`} />

      {related.length ? (
        <section aria-labelledby="related-heading" className="page grid gap-6 pb-[var(--space-section)]">
          <h2 id="related-heading" className="h3">
            More {noun(m)} models
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/models/${r.slug}`} className="flex items-center gap-3 rounded-panel border border-line bg-surface p-3 transition-colors hover:border-line-strong">
                  <ModelMark slug={r.family.id} className="size-10" />
                  <span className="grid min-w-0">
                    <span className="truncate font-semibold">{r.label}</span>
                    <span className="truncate text-[13px] text-ink-3">
                      {r.maker} · {r.inputs.join(", ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
