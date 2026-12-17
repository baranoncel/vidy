"use client";

import { Check, ChevronDown } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { ToolModel } from "@/lib/tools/fal-tools";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/overlays";
import { costTiers, modelFacts, type ComposerPrice, type CostTier, type ModelFacts } from "./model-facts";
import { composerSkin, type ComposerTone } from "./skin";

interface ModelMenuProps {
  models: ToolModel[];
  prices: ComposerPrice[];
  value: string;
  onChange: (slug: string) => void;
  tone: ComposerTone;
}

type FilterId = "all" | "sound" | "4k" | "long" | "value";

interface Filter {
  id: FilterId;
  label: string;
  keep: (facts: ModelFacts, tier: CostTier | undefined) => boolean;
}

const FILTERS: Filter[] = [
  { id: "all", label: "All", keep: () => true },
  { id: "sound", label: "With sound", keep: (f) => f.sound },
  { id: "4k", label: "4K and up", keep: (f) => f.maxResolution === "4K" || f.maxResolution === "8K" },
  { id: "long", label: "15 s and longer", keep: (f) => (f.maxSeconds ?? 0) >= 15 },
  { id: "value", label: "Lowest cost", keep: (_f, t) => t === 1 },
];

const COST_WORDS: Record<CostTier, string> = { 1: "low", 2: "moderate", 3: "high", 4: "premium" };

/** A small mark built from the maker's initials; never a company logo. */
function MakerMark({ maker, className }: { maker: string; className?: string }) {
  const initials = maker
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  let hue = 0;
  for (const ch of maker) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-7 shrink-0 place-items-center rounded-[8px] text-[11px] font-bold tracking-tight text-white", className)}
      style={{ background: `linear-gradient(140deg, hsl(${hue} 70% 46%), hsl(${(hue + 40) % 360} 75% 30%))` }}
    >
      {initials}
    </span>
  );
}

function CostBars({ tier, tone }: { tier: CostTier; tone: ComposerTone }) {
  const skin = composerSkin(tone);
  return (
    <span className="flex items-end gap-[3px]" role="img" aria-label={`Cost ${COST_WORDS[tier]}`}>
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className={cn("w-[3px] rounded-full", n <= tier ? "bg-signal" : skin.barOff)} style={{ height: 5 + n * 2.5 }} />
      ))}
    </span>
  );
}

/** Model choice for the public prompt bar: what each model can do, side by side, with cost as a relative scale. */
export function ModelMenu({ models, prices, value, onChange, tone }: ModelMenuProps) {
  const skin = composerSkin(tone);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<FilterId>("all");
  const listRef = useRef<HTMLDivElement>(null);
  const tiers = useMemo(() => costTiers(models, prices), [models, prices]);
  const facts = useMemo(() => new Map(models.map((m) => [m.slug, modelFacts(m)])), [models]);
  const current = models.find((m) => m.slug === value) ?? models[0];
  const currentFacts = facts.get(current.slug)!;
  const active = FILTERS.find((f) => f.id === filter)!;
  const shown = models.filter((m) => active.keep(facts.get(m.slug)!, tiers.get(m.slug)));
  const usefulFilters = FILTERS.filter((f) => f.id === "all" || models.some((m) => f.keep(facts.get(m.slug)!, tiers.get(m.slug))));

  const onListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const options = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("[role=option]") ?? []);
    const at = options.indexOf(document.activeElement as HTMLButtonElement);
    const next = options[(at + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length];
    next?.focus();
    e.preventDefault();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn("group flex h-10 min-w-0 max-w-full items-center gap-2.5 rounded-full border py-1 pl-1 pr-3 text-left transition-colors", skin.chip)}
        aria-label={`Model: ${current.label}`}
      >
        <MakerMark maker={currentFacts.maker} className="size-8 rounded-full" />
        <span className="grid min-w-0 leading-tight">
          <span className="truncate text-[13.5px] font-semibold">{current.label}</span>
          <span className={cn("truncate text-[11px]", skin.muted)}>
            {currentFacts.maker}
          </span>
        </span>
        <ChevronDown className={cn("size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180", skin.muted)} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        className={cn("w-[min(30rem,calc(100vw-1.5rem))] overflow-hidden p-0", skin.panel)}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          listRef.current?.querySelector<HTMLButtonElement>("[aria-selected=true]")?.focus();
        }}
      >
        <div className={cn("flex items-center justify-between gap-3 border-b px-4 pb-3 pt-3.5", skin.divider)}>
          <p className="text-[13px] font-semibold">Choose a model</p>
          <p className={cn("flex items-center gap-1.5 text-[11px]", skin.muted)}>
            <CostBars tier={2} tone={tone} /> relative cost at default settings
          </p>
        </div>
        {usefulFilters.length > 2 ? (
          <div className={cn("flex gap-1.5 overflow-x-auto border-b px-3 py-2.5 [scrollbar-width:none]", skin.divider)} role="group" aria-label="Filter models">
            {usefulFilters.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn("shrink-0 rounded-full px-3 py-1 text-[12px] font-medium transition-colors", filter === f.id ? skin.pillOn : skin.pillOff)}
              >
                {f.label}
              </button>
            ))}
          </div>
        ) : null}
        <div ref={listRef} role="listbox" aria-label="Models" onKeyDown={onListKeyDown} className="max-h-[min(26rem,60vh)] overflow-y-auto p-1.5">
          {shown.map((m) => {
            const f = facts.get(m.slug)!;
            const tier = tiers.get(m.slug);
            const selected = m.slug === current.slug;
            return (
              <button
                key={m.slug}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(m.slug);
                  setOpen(false);
                }}
                className={cn(
                  "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-[12px] px-2.5 py-2.5 text-left outline-none transition-colors focus-visible:shadow-none",
                  selected ? skin.optionOn : skin.optionHover,
                )}
              >
                <MakerMark maker={f.maker} />
                <span className="grid min-w-0 gap-1">
                  <span className="flex items-center gap-2 text-[13.5px] font-semibold">
                    <span className="truncate">{m.label}</span>
                    {selected ? <Check className="size-3.5 shrink-0 text-signal" aria-label="Selected" /> : null}
                  </span>
                  <span className={cn("line-clamp-2 text-[12px] leading-snug", skin.muted)}>{m.note}</span>
                  <span className="flex flex-wrap gap-1 pt-0.5">
                    {f.maxResolution ? <Tag tone={tone}>{f.maxResolution}</Tag> : null}
                    {f.maxSeconds ? <Tag tone={tone}>{`up to ${f.maxSeconds} s`}</Tag> : null}
                    {f.sound ? <Tag tone={tone}>Sound</Tag> : null}
                  </span>
                </span>
                {tier ? (
                  <span className="pt-1">
                    <CostBars tier={tier} tone={tone} />
                  </span>
                ) : (
                  <span />
                )}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function Tag({ tone, children }: { tone: ComposerTone; children: string }) {
  return <span className={cn("rounded-[5px] px-1.5 py-px font-mono text-[10px] uppercase tracking-wide", composerSkin(tone).tag)}>{children}</span>;
}
