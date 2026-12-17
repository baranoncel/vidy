"use client";

import { Check, ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { estimateFalUsd, falUsdToCoins, type FalUnit } from "@/lib/pricing";
import { defaultValues, type ToolModel } from "@/lib/tools/fal-tools";
import { cn } from "@/lib/utils";
import { Label } from "@/ui/field";
import { ModelMark } from "@/ui/model-mark";
import type { ModelPriceRow } from "./ToolRunner";

interface ModelPickerProps {
  models: ToolModel[];
  prices: ModelPriceRow[];
  value: string;
  onChange: (slug: string) => void;
  disabled: boolean;
}

/** The price of a model at its default settings, before any file is measured. */
function startingCoins(model: ToolModel, prices: ModelPriceRow[]): number | null {
  const price = prices.find((p) => p.slug === model.slug);
  if (!price) return null;
  const usd = estimateFalUsd(price.unit as FalUnit, price.unitPriceUsd, model.estimate(defaultValues(model), { mediaSeconds: {}, mediaKinds: {}, mediaFrames: {} }));
  return falUsdToCoins(usd);
}

/** One line for the chosen model; the full list opens on demand so the inputs stay above the fold. */
export function ModelPicker({ models, prices, value, onChange, disabled }: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const current = models.find((m) => m.slug === value) ?? models[0];

  return (
    <div className="grid gap-2">
      <Label>Model</Label>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-3 rounded-panel border border-line-strong bg-surface p-3.5 text-left transition-colors hover:border-ink disabled:opacity-60"
      >
        <ModelMark slug={current.slug} className="size-9 rounded-[10px] ring-1 ring-line" />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-sm font-semibold">{current.label}</span>
          <span className="truncate text-[13px] text-ink-3">{current.note}</span>
        </span>
        <span className="tabular shrink-0 text-[11.5px] text-ink-3">{models.length} models</span>
        <ChevronDown className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open ? (
        <fieldset id={listId} className="max-h-[26rem] overflow-y-auto rounded-panel border border-line bg-surface p-1.5">
          <legend className="sr-only">Choose a model</legend>
          <p className="flex justify-between px-3 pb-1 pt-1.5 text-[11.5px] text-ink-3">
            <span>Model</span>
            <span>Starting price, computational credits</span>
          </p>
          {models.map((m) => {
            const coins = startingCoins(m, prices);
            const checked = m.slug === current.slug;
            return (
              <label
                key={m.slug}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-[10px] px-3 py-2.5 transition-colors hover:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-signal",
                  checked && "bg-surface-2",
                )}
              >
                <input
                  type="radio"
                  name={listId}
                  value={m.slug}
                  checked={checked}
                  onChange={() => {
                    onChange(m.slug);
                    setOpen(false);
                  }}
                  className="sr-only"
                />
                <ModelMark slug={m.slug} className="mt-0.5 size-7 rounded-[8px] ring-1 ring-line" />
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {m.label}
                    {checked ? <Check className="size-3.5 text-signal-text" aria-label="Selected" /> : null}
                  </span>
                  <span className="text-[12.5px] text-ink-3">{m.note}</span>
                </span>
                {coins !== null && coins > 0 ? (
                  <span className="tabular shrink-0 pt-0.5 text-right text-[11.5px] text-ink-3">
                    from <span className="text-ink">{coins.toLocaleString("en-US")}</span>
                  </span>
                ) : coins === 0 ? (
                  // Priced per second of the file, which is not measured yet.
                  <span className="shrink-0 pt-0.5 text-right text-[11.5px] text-ink-3">by length</span>
                ) : null}
              </label>
            );
          })}
        </fieldset>
      ) : null}
    </div>
  );
}
