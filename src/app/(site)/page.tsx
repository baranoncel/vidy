import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, AudioLines, Captions, Check, Scissors, ShieldCheck, Undo2, Wand2 } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { liveToolsByCategory } from "@/content/tools";
import { PLAN_ORDER, PLANS, formatPrice } from "@/lib/plans";
import { STATIC_PAGES } from "@/lib/public-pages";
import { pageMetadata, softwareApplicationLd } from "@/lib/seo";
import { FaqList } from "@/site/FaqList";
import { AgentDemo } from "@/site/home/AgentDemo";
import { Button } from "@/ui/button";

const PAGE = STATIC_PAGES.find((p) => p.path === "/")!;
export const metadata: Metadata = pageMetadata(PAGE);

const PRINCIPLES = [
  { icon: Scissors, title: "It cuts on the word", text: "Edits come from a word-level transcript, so a cut lands between words instead of halfway through one." },
  { icon: ShieldCheck, title: "It checks its own work", text: "After an edit it looks at frames of the result and fixes clipped words, captions out of sync or text off screen." },
  { icon: Undo2, title: "Every change is a step", text: "Each edit lands on the timeline history. Scrub it, undo one step, or keep them all." },
  { icon: Wand2, title: "It asks before spending", text: "AI steps show their coin cost first and wait for your OK. Failed runs are refunded automatically." },
];

const FAQ = [
  {
    q: "What is Vidy?",
    a: "Vidy is an online video editor with two AI agents. The editing agent edits your footage from a word-level transcript when you describe what you want. The generator agent turns a prompt into a video built from AI-generated scenes, voiceover and music. Both hand you a normal timeline you can keep editing by hand.",
  },
  {
    q: "Is Vidy free?",
    a: "Yes. The Free plan lets you edit and export in 720p with a small watermark, and new accounts get 500 coins to try the AI tools. Paid plans start at $9 a month for 1080p exports without a watermark and 10,000 coins every month.",
  },
  {
    q: "What are coins?",
    a: "Coins pay for AI work such as generating video, voiceovers or transcripts. One coin is worth $0.001. Every run shows its price in coins before it starts, and if a run fails the coins go back to your balance.",
  },
  {
    q: "Do I need to install anything?",
    a: "No. Vidy runs in a modern browser such as Chrome, Edge, Firefox or Safari. The editor is designed for a laptop or desktop screen.",
  },
];

function Hero() {
  return (
    <section className="grain overflow-hidden">
      <div className="page grid gap-14 pb-20 pt-14 md:pt-20 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-10">
        <div className="grid content-start gap-7">
          <p className="eyebrow flex items-center gap-2">
            <span className="inline-block size-1.5 rounded-full bg-signal ring-4 ring-signal/30" />
            AI video editor
          </p>
          <h1 className="h1 max-w-[12ch] text-balance">
            Edit video by <span className="accent-serif text-[1.08em]">telling</span> it what you want.
          </h1>
          <p className="lead max-w-[46ch]">
            Describe the edit and the Vidy agent makes it on a real timeline: cutting pauses and filler words, adding captions,
            reframing for Shorts. Or start from a prompt and get a finished, editable video.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="xl">
              <Link href="/register">
                Start editing free <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="xl" variant="outline">
              <Link href="/pricing">See pricing</Link>
            </Button>
          </div>
          <p className="text-sm text-ink-3">No card needed. 500 free coins for the AI tools.</p>
        </div>
        <AgentDemo />
      </div>
    </section>
  );
}

function TwoAgents() {
  return (
    <section aria-labelledby="agents-heading" className="page py-[var(--space-section)]">
      <div className="mb-12 grid gap-4 md:grid-cols-[1fr_1fr] md:items-end">
        <h2 id="agents-heading" className="h2 max-w-[16ch]">
          Two agents. <span className="accent-serif">One</span> timeline.
        </h2>
        <p className="lead max-w-[48ch] md:justify-self-end">
          Start with footage you shot, or with nothing but an idea. Either way you end up in the same editor, where every
          change can be adjusted by hand.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <article className="surface-editor grid content-between gap-10 rounded-feature bg-paper p-8 text-ink shadow-2 md:p-10">
          <div className="grid gap-3">
            <p className="eyebrow">For footage you have</p>
            <h3 className="h3">The editing agent</h3>
            <p className="max-w-[52ch] leading-relaxed text-ink-2">
              Upload a talking-head video, a podcast or a tutorial and say what you want. It transcribes every word, plans
              the edit, applies it and shows you each step.
            </p>
          </div>
          <ul className="grid gap-2.5 text-[15px] sm:grid-cols-2">
            {["Remove filler words and silences", "Edit by deleting text", "Captions in your style", "Vertical clips from long videos"].map((t) => (
              <li key={t} className="flex gap-2.5 text-ink-2">
                <Check className="mt-1 size-4 shrink-0 text-signal" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </article>
        <article className="grid content-between gap-10 rounded-feature border border-line bg-surface p-8 shadow-1 md:p-10">
          <div className="grid gap-3">
            <p className="eyebrow">For ideas you have</p>
            <h3 className="h3">The video generator agent</h3>
            <p className="max-w-[46ch] leading-relaxed text-ink-2">
              Describe the video. It writes the script, generates each scene, the voiceover and the music, and assembles it all
              into an editable project.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2" aria-hidden="true">
            {["Script", "Scenes", "Voice and music"].map((s, i) => (
              <div key={s} className="grid gap-2 rounded-[12px] bg-surface-2 p-3">
                <span className="tabular text-xs text-ink-3">0{i + 1}</span>
                <span className="text-sm font-medium">{s}</span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}

function Principles() {
  return (
    <section aria-labelledby="principles-heading" className="border-y border-line bg-surface-2/50">
      <div className="page grid gap-12 py-[var(--space-section)] lg:grid-cols-[1fr_2fr]">
        <div className="grid content-start gap-4">
          <h2 id="principles-heading" className="h2 max-w-[13ch]">
            Edits you can <span className="accent-serif">trust</span>.
          </h2>
          <p className="max-w-[36ch] leading-relaxed text-ink-2">
            An AI that edits video has to be precise and honest about what it did. These are the rules ours follows.
          </p>
        </div>
        <ol className="grid gap-x-10 gap-y-12 sm:grid-cols-2">
          {PRINCIPLES.map((p, i) => (
            <li key={p.title} className="grid content-start gap-3 border-t border-ink pt-5">
              <div className="flex items-center justify-between">
                <span className="tabular text-sm text-ink-3">0{i + 1}</span>
                <p.icon className="size-5 text-ink-3" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-semibold tracking-tight">{p.title}</h3>
              <p className="leading-relaxed text-ink-2">{p.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ToolIndex() {
  const groups = liveToolsByCategory().filter((g) => g.category.id !== "agents");
  if (!groups.length) return null;
  return (
    <section aria-labelledby="tools-heading" className="page py-[var(--space-section)]">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <h2 id="tools-heading" className="h2 max-w-[18ch]">
          Every tool, inside the editor.
        </h2>
        <Button asChild variant="outline">
          <Link href="/tools">
            All tools <ArrowRight />
          </Link>
        </Button>
      </div>
      <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map(({ category, tools }) => (
          <div key={category.id} className="grid content-start gap-4">
            <div className="grid gap-1">
              <h3 className="font-semibold">{category.name}</h3>
              <p className="text-sm text-ink-3">{category.blurb}</p>
            </div>
            <ul className="grid gap-1 border-t border-line pt-3">
              {tools.map((t) => (
                <li key={t.slug}>
                  <Link href={`/tools/${t.slug}`} className="group flex items-center justify-between rounded-[8px] py-1.5 text-[15px] text-ink-2 hover:text-ink">
                    {t.name}
                    <ArrowRight className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,transform] group-hover:translate-x-0 group-hover:opacity-100" aria-hidden="true" />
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
            Start free. Pay for exports and AI as you grow.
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
                <dd className="text-[13px] text-ink-3">
                  {p.maxExportHeight === 2160 ? "4K" : `${p.maxExportHeight}p`}
                  {p.watermark ? " with watermark" : ""}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}

function ClosingCta() {
  return (
    <section className="page pt-[var(--space-section)]">
      <div className="surface-editor relative overflow-hidden rounded-media bg-paper px-8 py-16 text-ink md:px-16 md:py-24">
        <div aria-hidden="true" className="absolute -right-24 -top-24 size-80 rounded-full bg-signal/15 blur-3xl" />
        <div className="relative grid max-w-2xl gap-6">
          <h2 className="display text-[clamp(2.6rem,1.6rem+4vw,5rem)]">Your next edit is a sentence away.</h2>
          <div className="flex flex-wrap items-center gap-4">
            <Button asChild size="xl" variant="signal">
              <Link href="/register">
                <AudioLines /> Start free
              </Link>
            </Button>
            <span className="flex items-center gap-2 text-sm text-ink-3">
              <Captions className="size-4" aria-hidden="true" /> 720p exports on the Free plan
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  const offers = PLAN_ORDER.map((id) => ({ name: PLANS[id].name, priceUsd: PLANS[id].priceUsdCents / 100 }));
  return (
    <>
      <JsonLd id="home-software" data={softwareApplicationLd(offers)} />
      <Hero />
      <TwoAgents />
      <Principles />
      <ToolIndex />
      <PlanStrip />
      <FaqList id="home" items={FAQ} />
      <ClosingCta />
    </>
  );
}
