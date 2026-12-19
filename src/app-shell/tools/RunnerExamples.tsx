"use client";

import { ExpandButton } from "@/ui/lightbox";
import { ArrowUpRight, CornerDownLeft, FolderOpen, PenLine, SlidersHorizontal, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { RunnerExample } from "@/content/runner-examples";
import { cn } from "@/lib/utils";
import { LoopVideo } from "@/site/media/LoopVideo";
import { SoundButton } from "@/site/media/SoundButton";
import { AudioPlayer } from "@/ui/player/AudioPlayer";

interface RunnerExamplesProps {
  examples: RunnerExample[];
  /** What the tool makes, e.g. "video". */
  noun: string;
  /** Model names by slug, for the caption. */
  modelLabels: Record<string, string>;
  /** Loads the example's prompt and settings into the form; absent for tools without a prompt. */
  onUse?: (example: RunnerExample) => void;
}

/** The result panel before the first run: real results made with this tool, one large and the rest to pick from. */
export function RunnerExamples({ examples, noun, modelLabels, onUse }: RunnerExamplesProps) {
  const [index, setIndex] = useState(0);
  if (examples.every((e) => e.kind === "audio")) return <AudioExamples examples={examples} noun={noun} modelLabels={modelLabels} onUse={onUse} />;
  const current = examples[Math.min(index, examples.length - 1)];
  const modelLabel = modelLabels[current.model];

  return (
    <div className="grid gap-4 rounded-feature border border-line bg-surface p-3 sm:p-4">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p className="eyebrow">Made with this tool</p>
        <p className="text-[12px] text-ink-3">Your {noun} appears here when you run it</p>
      </div>

      <figure className="grid gap-3">
        <div data-media className="group relative grid max-h-[30rem] place-items-center overflow-hidden rounded-panel bg-[#0a0a0b]">
          {current.sound ? <SoundButton key={`s-${current.id}`} label={current.title} className="absolute bottom-3 right-3" /> : null}
          <ExpandButton
            media={{ kind: current.kind === "video" ? "video" : "image", src: current.src, poster: current.still, title: current.title, caption: current.prompt || undefined }}
            className="absolute right-3 top-3 z-10 opacity-100"
          />
          {current.kind === "video" ? (
            <LoopVideo key={current.id} src={current.src} poster={current.still} width={current.width} height={current.height} label={current.title} className="max-h-[30rem] w-auto" soundSrc={current.sound ? current.src : undefined} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- CDN media with known size
            <img key={current.id} src={current.src} width={current.width} height={current.height} alt={current.title} className="block h-auto max-h-[30rem] w-auto max-w-full" />
          )}
          {current.before ? (
            <span className="absolute left-3 top-3 grid gap-1">
              <span className="w-fit rounded-chip bg-black/70 px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-white/80">Before</span>
              {/* eslint-disable-next-line @next/next/no-img-element -- CDN media with known size */}
              <img src={current.before} alt="" className="w-20 rounded-[10px] shadow-3 ring-2 ring-black/60 sm:w-28" />
            </span>
          ) : null}
        </div>
        <figcaption className="grid gap-3 px-1">
          {current.prompt ? <p className="line-clamp-3 text-[14px] leading-relaxed text-ink-2">&ldquo;{current.prompt}&rdquo;</p> : <p className="text-[14px] text-ink-2">{current.title}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {modelLabel ? <span className="rounded-chip bg-surface-2 px-2 py-1 text-[12px] font-medium text-ink-2">{modelLabel}</span> : null}
            <span className="flex-1" />
            {current.templateSlug ? (
              <Link href={`/templates/${current.templateSlug}`} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium text-ink-2 hover:text-ink">
                Template <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : null}
            {onUse && current.prompt ? (
              <button type="button" onClick={() => onUse(current)} className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-ink-inverse transition-transform active:scale-[0.97]">
                <CornerDownLeft className="size-3.5" aria-hidden="true" /> Use this prompt
              </button>
            ) : null}
          </div>
        </figcaption>
      </figure>

      {examples.length > 1 ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="More examples">
          {examples.map((e, i) => (
            <li key={e.id}>
              <button
                type="button"
                aria-pressed={i === index}
                aria-label={e.title}
                onClick={() => setIndex(i)}
                className={cn("block aspect-square w-full overflow-hidden rounded-[12px] ring-2 transition-[box-shadow,opacity]", i === index ? "ring-signal" : "opacity-70 ring-transparent hover:opacity-100")}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- CDN media with known size */}
                <img src={e.still} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Audio has no picture to show large: every real track is a player, with its prompt and model. */
function AudioExamples({ examples, noun, modelLabels, onUse }: RunnerExamplesProps) {
  return (
    <div className="grid gap-4 rounded-feature border border-line bg-surface p-3 sm:p-4">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p className="eyebrow">Made with this tool</p>
        <p className="text-[12px] text-ink-3">Your {noun} appears here when you run it</p>
      </div>
      <ul className="grid gap-3">
        {examples.map((e) => (
          <li key={e.id} className="grid gap-2.5 rounded-panel border border-line bg-surface-2/60 p-3">
            <AudioPlayer src={e.src} label={e.title} preload="metadata" />
            <p className="line-clamp-2 px-1 text-[13.5px] leading-relaxed text-ink-2">&ldquo;{e.prompt}&rdquo;</p>
            <div className="flex flex-wrap items-center gap-2 px-1">
              {modelLabels[e.model] ? <span className="rounded-chip bg-surface px-2 py-1 text-[12px] font-medium text-ink-2">{modelLabels[e.model]}</span> : null}
              <span className="flex-1" />
              {onUse ? (
                <button type="button" onClick={() => onUse(e)} className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-ink-inverse transition-transform active:scale-[0.97]">
                  <CornerDownLeft className="size-3.5" aria-hidden="true" /> Use this prompt
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The result panel for a tool with no example runs yet: what happens, in three steps. */
export function RunnerSteps({ noun, action, needsFile }: { noun: string; action: string; needsFile: boolean }) {
  const steps = [
    needsFile ? { icon: Upload, title: "Add your file", text: "Drop it on the left. It is uploaded and checked before anything is charged." } : { icon: PenLine, title: "Describe it", text: "Write what you want on the left, in plain words." },
    { icon: SlidersHorizontal, title: "Pick the settings", text: "The cost updates as you change them, before you run." },
    { icon: FolderOpen, title: `${action}`, text: `Your ${noun} appears here and is saved to your library, so you can leave the page.` },
  ];
  return (
    <div className="grid min-h-[22rem] content-center gap-6 rounded-feature border border-line bg-surface p-6 sm:p-8">
      <p className="eyebrow">How it works</p>
      <ol className="grid gap-5">
        {steps.map((step, i) => (
          <li key={step.title} className="grid grid-cols-[auto_1fr] items-start gap-4">
            <span className="relative grid size-11 place-items-center rounded-[14px] bg-surface-2 text-ink">
              <step.icon className="size-5" aria-hidden="true" />
              <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-signal font-mono text-[11px] font-bold text-signal-ink">{i + 1}</span>
            </span>
            <span className="grid gap-0.5 pt-0.5">
              <span className="font-semibold">{step.title}</span>
              <span className="text-sm text-ink-3">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
