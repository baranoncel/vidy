"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import { BUILDER_PRESETS, type BuilderPresetId } from "./presets";
import { defaultChoice, type BuilderChoice } from "./types";

interface PromptBuilderProps {
  preset: BuilderPresetId;
}

/**
 * Pick options, see the full prompt they make and open the tool with it.
 * Nothing runs or costs anything until the user generates.
 */
export function PromptBuilder({ preset }: PromptBuilderProps) {
  const { groups, prompt: compose, href: link, cta, note } = BUILDER_PRESETS[preset];
  const [choice, setChoice] = useState<BuilderChoice>(() => defaultChoice(groups));
  const [copied, setCopied] = useState(false);
  const prompt = useMemo(() => compose(choice), [compose, choice]);
  const href = link(choice);

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid gap-5 rounded-feature border border-white/10 bg-white/[0.04] p-5 md:p-6">
      <div className="grid gap-4">
        {groups.map((g) => (
          <fieldset key={g.id} className="grid gap-2">
            <legend className="mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/50">{g.label}</legend>
            <div className="flex flex-wrap gap-1.5">
              {g.options.map((o) => {
                const on = choice[g.id] === o.value;
                return (
                  <label
                    key={o.value}
                    className={`inline-flex h-9 cursor-pointer items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-white/60 ${
                      on ? "border-signal bg-signal text-signal-ink" : "border-white/15 text-white/80 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    <input type="radio" name={g.id} value={o.value} checked={on} onChange={() => setChoice((c) => ({ ...c, [g.id]: o.value }))} className="sr-only" />
                    {o.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="grid gap-3 rounded-panel border border-white/10 bg-black/40 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/50">Prompt</span>
          <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white/70 hover:text-white">
            {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <p className="text-[14px] leading-relaxed text-white/85" aria-live="polite">
          {prompt}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Link href={href} className="inline-flex h-12 items-center gap-2 rounded-full bg-signal px-6 font-semibold text-signal-ink transition-transform hover:-translate-y-0.5">
          {cta} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        <span className="text-[13px] text-white/55">{note}</span>
      </div>
    </div>
  );
}
