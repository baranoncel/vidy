"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { referenceLimit, supports, type GeneratorKind, type ModelFamily } from "@/lib/tools/generator";
import { cn } from "@/lib/utils";
import { modelFacts, modelMaker, type ModelFacts } from "@/site/composer/model-facts";
import { ModelMark } from "@/ui/model-mark";

export interface FamilyView {
  family: ModelFamily;
  /** Credits for the cheapest priced endpoint at its defaults. */
  fromCoins: number | null;
}

type Filter = "all" | "references" | "frames" | "sound";

/** The family's best facts across its endpoints: the largest size and longest clip any of them offers. */
export function familyFacts(f: ModelFamily): ModelFacts {
  const all = f.members.map((m) => modelFacts(m.model));
  const bySize = all.find((x) => x.maxResolution) ?? all[0];
  const seconds = all.map((x) => x.maxSeconds ?? 0);
  return { maker: modelMaker(f.id), sound: all.some((x) => x.sound), maxResolution: bySize.maxResolution, maxSeconds: Math.max(...seconds) || null };
}

/** The inputs a family takes, in words. */
export function familyInputs(f: ModelFamily, kind: GeneratorKind): string[] {
  const out: string[] = [];
  if (supports(f, "text")) out.push("Prompt");
  if (supports(f, "image")) out.push("Start frame");
  if (supports(f, "frames")) out.push("End frame");
  const refs = referenceLimit(f);
  if (refs) out.push(kind === "image" ? `Up to ${refs} images` : `Up to ${refs} references`);
  return out;
}

const FILTERS: { id: Filter; label: string; test: (f: ModelFamily) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "references", label: "Characters and products", test: (f) => referenceLimit(f) > 0 },
  { id: "frames", label: "First and last frame", test: (f) => supports(f, "frames") },
  { id: "sound", label: "With sound", test: (f) => familyFacts(f).sound },
];

interface FamilyPickerProps {
  kind: GeneratorKind;
  families: FamilyView[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}

export function FamilyPicker({ kind, families, value, onChange, disabled }: FamilyPickerProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const current = families.find((f) => f.family.id === value) ?? families[0];
  const facts = familyFacts(current.family);
  const filters = kind === "image" ? FILTERS.filter((x) => x.id === "all" || x.id === "references") : FILTERS;
  const shown = families.filter((f) => filters.find((x) => x.id === filter)!.test(f.family));

  return (
    <div className="grid gap-1.5">
      <span className="text-[13px] font-medium text-ink-2">Model</span>
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger
          type="button"
          disabled={disabled}
          className="group flex w-full items-center gap-3 rounded-panel border border-line bg-surface p-2.5 text-left transition-colors hover:border-line-strong data-[state=open]:border-ink-3"
        >
          <ModelMark slug={current.family.id} className="size-10 shrink-0" />
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="truncate font-semibold">{current.family.label}</span>
            <span className="truncate text-[12.5px] text-ink-3">
              {facts.maker} · {familyInputs(current.family, kind).join(", ")}
            </span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-ink-3 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="start"
            sideOffset={8}
            collisionPadding={12}
            className="z-50 grid max-h-[min(36rem,calc(100vh-6rem))] w-[min(30rem,calc(100vw-1.5rem))] grid-rows-[auto_1fr] gap-2 rounded-feature border border-line bg-surface p-2 shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0"
          >
            <div className="hide-scrollbar flex gap-1 overflow-x-auto p-1">
              {filters.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setFilter(x.id)}
                  aria-pressed={filter === x.id}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-3 text-[12.5px] font-medium transition-colors",
                    filter === x.id ? "border-ink bg-ink text-paper" : "border-line text-ink-2 hover:border-line-strong hover:text-ink",
                  )}
                >
                  {x.label}
                </button>
              ))}
            </div>
            <ul role="listbox" aria-label="Models" className="grid content-start gap-0.5 overflow-y-auto pr-0.5">
              {shown.map(({ family, fromCoins }) => {
                const f = familyFacts(family);
                const selected = family.id === current.family.id;
                return (
                  <li key={family.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(family.id);
                        setOpen(false);
                      }}
                      className={cn("flex w-full items-start gap-3 rounded-panel p-2.5 text-left transition-colors", selected ? "bg-signal/10" : "hover:bg-surface-2")}
                    >
                      <ModelMark slug={family.id} className="size-9 shrink-0" />
                      <span className="grid min-w-0 flex-1 gap-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-semibold">{family.label}</span>
                          <span className="tabular shrink-0 text-[12px] text-ink-3">{fromCoins === null ? "" : `from ${fromCoins.toLocaleString("en-US")}`}</span>
                        </span>
                        <span className="text-[12.5px] text-ink-3">{f.maker}</span>
                        <span className="flex flex-wrap gap-1">
                          {familyInputs(family, kind).map((t) => (
                            <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-ink-2">
                              {t}
                            </span>
                          ))}
                          {f.maxResolution ? <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-3">{f.maxResolution}</span> : null}
                          {f.maxSeconds ? <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-3">up to {f.maxSeconds} s</span> : null}
                          {kind === "video" && f.sound ? <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-3">Sound</span> : null}
                        </span>
                      </span>
                      {selected ? <Check className="mt-1 size-4 shrink-0 text-signal" aria-hidden="true" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  );
}
