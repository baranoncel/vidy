"use client";

import { ArrowUp, ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { estimateFalUsd, falUsdToCoins, type FalUnit } from "@/lib/pricing";
import { defaultValues, getFalTool, getToolModel, type ToolField, type Values } from "@/lib/tools/fal-tools";
import { prefillQuery } from "@/lib/tools/prefill";
import { cn } from "@/lib/utils";

export interface ComposerMode {
  /** fal tool id, e.g. "text-to-video". */
  toolId: string;
  /** Public slug of the app tool page the composer opens. */
  slug: string;
  label: string;
}

export interface ComposerPrice {
  slug: string;
  unit: string;
  unitPriceUsd: number;
}

interface PromptComposerProps {
  modes: ComposerMode[];
  prices: ComposerPrice[];
  /** Ideas shown under the box; clicking one fills the prompt. */
  suggestions?: string[];
  tone?: "dark" | "light";
  className?: string;
}

type ChipField = Extract<ToolField, { kind: "select" | "toggle" }>;
const CHIP_FIELDS = ["duration", "aspect", "resolution", "quality", "audio"];

/** The prompt bar on public pages: pick a model and settings, then continue in the app with everything carried over. */
export function PromptComposer({ modes, prices, suggestions = [], tone = "dark", className }: PromptComposerProps) {
  const router = useRouter();
  const [modeIndex, setModeIndex] = useState(0);
  const mode = modes[modeIndex];
  const tool = getFalTool(mode.toolId)!;
  const [modelSlug, setModelSlug] = useState(tool.models[0].slug);
  const model = tool.models.some((m) => m.slug === modelSlug) ? getToolModel(tool, modelSlug) : tool.models[0];
  const [settings, setSettings] = useState<Values>({});
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);

  const values: Values = { ...defaultValues(model), ...settings, prompt };
  const promptField = model.fields.find((f) => f.kind === "prompt");
  const chips = model.fields.filter((f): f is ChipField => (f.kind === "select" || f.kind === "toggle") && CHIP_FIELDS.includes(f.name));
  const needsMedia = model.fields.find((f) => f.kind === "media");
  const price = prices.find((p) => p.slug === model.slug);
  const coins = price ? falUsdToCoins(estimateFalUsd(price.unit as FalUnit, price.unitPriceUsd, model.estimate(values, { mediaSeconds: {}, mediaKinds: {} }))) : null;
  const maxLength = promptField?.kind === "prompt" ? promptField.maxLength : 2500;
  const canSubmit = !busy && (prompt.trim().length > 0 || (promptField?.kind === "prompt" && !promptField.required));

  const switchMode = (i: number) => {
    setModeIndex(i);
    setModelSlug(getFalTool(modes[i].toolId)!.models[0].slug);
    setSettings({});
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    const carried: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(values)) if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") carried[k] = v;
    router.push(`/app/tools/${mode.slug}?${prefillQuery(model.slug, { ...carried, prompt: prompt.trim() })}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit();
  };

  const dark = tone === "dark";
  const chipClass = cn(
    "h-8 appearance-none rounded-full border px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2",
    dark ? "border-white/15 bg-white/8 text-white hover:bg-white/14 focus-visible:ring-white/60 [&>option]:text-ink" : "border-line-strong bg-surface text-ink hover:bg-surface-2 focus-visible:ring-ink",
  );

  return (
    <div className={cn("grid gap-3", className)}>
      <form
        onSubmit={submit}
        aria-label="Describe what to create"
        className={cn(
          "grid gap-3 rounded-[22px] border p-3 shadow-3 backdrop-blur-xl sm:p-4",
          dark ? "border-white/14 bg-[#141416]/80 text-white" : "border-line-strong bg-surface text-ink",
        )}
      >
        {modes.length > 1 ? (
          <div role="tablist" aria-label="What to create" className="flex gap-1">
            {modes.map((m, i) => (
              <button
                key={m.toolId}
                type="button"
                role="tab"
                aria-selected={i === modeIndex}
                onClick={() => switchMode(i)}
                className={cn(
                  "rounded-full px-3 py-1 text-[13px] font-medium transition-colors",
                  i === modeIndex ? (dark ? "bg-white text-[#0a0a0b]" : "bg-ink text-ink-inverse") : dark ? "text-white/65 hover:text-white" : "text-ink-3 hover:text-ink",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        ) : null}

        <label className="sr-only" htmlFor="composer-prompt">
          Prompt
        </label>
        <textarea
          id="composer-prompt"
          rows={3}
          value={prompt}
          maxLength={maxLength}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={promptField?.kind === "prompt" && promptField.placeholder ? promptField.placeholder : "Describe what you want to see"}
          className={cn("w-full resize-none bg-transparent px-1 text-[16px] leading-relaxed outline-none sm:text-[17px]", dark ? "placeholder:text-white/40" : "placeholder:text-ink-3")}
        />

        <div className="flex flex-wrap items-center gap-2">
          {needsMedia ? (
            <span className={cn("flex h-8 items-center gap-1.5 rounded-full border border-dashed px-3 text-[13px]", dark ? "border-white/25 text-white/70" : "border-line-strong text-ink-3")}>
              <ImagePlus className="size-3.5" aria-hidden="true" /> Add your {needsMedia.label.toLowerCase()} next
            </span>
          ) : null}
          {tool.models.length > 1 ? (
            <select aria-label="Model" value={model.slug} onChange={(e) => { setModelSlug(e.target.value); setSettings({}); }} className={chipClass}>
              {tool.models.map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.label}
                </option>
              ))}
            </select>
          ) : null}
          {chips.map((f) =>
            f.kind === "select" ? (
              <select key={f.name} aria-label={f.label} value={String(values[f.name] ?? f.default)} onChange={(e) => setSettings((s) => ({ ...s, [f.name]: e.target.value }))} className={chipClass}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <button key={f.name} type="button" aria-pressed={values[f.name] === true} onClick={() => setSettings((s) => ({ ...s, [f.name]: values[f.name] !== true }))} className={chipClass}>
                Sound {values[f.name] === true ? "on" : "off"}
              </button>
            ),
          )}
          <div className="ml-auto flex items-center gap-3">
            {coins !== null ? <span className={cn("tabular text-[13px]", dark ? "text-white/60" : "text-ink-3")}>{coins.toLocaleString("en-US")} computational credits</span> : null}
            <button
              type="submit"
              disabled={!canSubmit}
              className="flex h-10 items-center gap-2 rounded-full bg-signal px-5 text-[15px] font-semibold text-signal-ink transition-[background-color,transform] hover:bg-signal-hover active:scale-[0.97] disabled:opacity-45"
            >
              {tool.action} <ArrowUp className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>

      {suggestions.length ? (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className={dark ? "text-white/55" : "text-ink-3"}>Try</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setPrompt(s)}
              className={cn("max-w-[22rem] truncate rounded-full border px-3 py-1 transition-colors", dark ? "border-white/15 text-white/80 hover:border-white/40 hover:text-white" : "border-line text-ink-2 hover:border-ink-3")}
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
