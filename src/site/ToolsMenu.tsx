"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { ArrowLeftRight, ArrowRight, ArrowUpRight, AudioLines, Captions, ChevronDown, Clapperboard, Image as ImageIcon, MessageSquareText, Scissors, Webcam, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { LoopVideo } from "./media/LoopVideo";
import type { NavGroup } from "./nav";

const ICONS: Record<string, LucideIcon> = {
  agents: MessageSquareText,
  "ai-video": Clapperboard,
  "ai-image": ImageIcon,
  "ai-audio": AudioLines,
  subtitles: Captions,
  editing: Scissors,
  convert: ArrowLeftRight,
  record: Webcam,
};

/**
 * Features: a category rail on the left, that category's features in the
 * middle and a real clip made with vidy on the right. Hovering or focusing a
 * category switches the panel, so the whole catalog fits without scrolling.
 */
export function ToolsMenu({ groups }: { groups: NavGroup[] }) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(groups[0]?.id ?? "");
  const active = groups.find((g) => g.id === activeId) ?? groups[0];
  const close = () => setOpen(false);
  if (!active) return null;
  const visual = active.visual ?? groups.find((g) => g.visual)?.visual ?? null;

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger className="group inline-flex h-9 items-center gap-1 rounded-control px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink data-[state=open]:bg-surface-2 data-[state=open]:text-ink">
        Features
        <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={10}
          className="z-50 max-h-[calc(100svh-5.5rem)] w-[min(68rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-feature border border-line bg-surface shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1"
        >
          <div className="grid lg:grid-cols-[15rem_minmax(0,1fr)_17rem]">
            <nav aria-label="Feature categories" className="grid content-start gap-0.5 border-b border-line p-2.5 lg:border-b-0 lg:border-r">
              {groups.map((g) => {
                const Icon = ICONS[g.id] ?? Clapperboard;
                const on = g.id === active.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onMouseEnter={() => setActiveId(g.id)}
                    onFocus={() => setActiveId(g.id)}
                    onClick={() => setActiveId(g.id)}
                    aria-current={on ? "true" : undefined}
                    className={cn(
                      "group/cat relative flex items-center gap-3 rounded-[10px] px-2.5 py-2 text-left text-sm transition-colors",
                      on ? "bg-surface-2 text-ink" : "text-ink-2 hover:bg-surface-2/60 hover:text-ink",
                    )}
                  >
                    <span className={cn("absolute inset-y-2 left-0 w-[3px] rounded-full bg-signal transition-opacity", on ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-[9px] border transition-colors", on ? "border-signal/40 bg-signal/10 text-signal-text" : "border-line bg-surface text-ink-3")}>
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{g.name}</span>
                    <span className="tabular text-[11px] text-ink-3">{g.links.length}</span>
                  </button>
                );
              })}
            </nav>

            <section key={active.id} aria-label={active.name} className="grid content-start gap-4 p-5 animate-in fade-in-0 slide-in-from-left-1 duration-200">
              <header className="grid gap-1">
                <p className="eyebrow">{active.name}</p>
                <p className="max-w-[46ch] text-[13.5px] text-ink-3">{active.blurb}</p>
              </header>
              <ul className="grid gap-1 sm:grid-cols-2">
                {active.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={close} className="group/link grid gap-0.5 rounded-[10px] px-3 py-2.5 transition-colors hover:bg-surface-2">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
                        {l.label}
                        <ArrowUpRight className="size-3.5 text-ink-3 opacity-0 transition-[opacity,transform] group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 group-hover/link:opacity-100" aria-hidden="true" />
                      </span>
                      {l.description ? <span className="line-clamp-1 text-[12.5px] text-ink-3">{l.description}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            {visual ? (
              <Link
                key={`v-${active.id}`}
                href={visual.href}
                onClick={close}
                className="group/vis relative m-2.5 hidden min-h-[26rem] overflow-hidden rounded-panel bg-black animate-in fade-in-0 duration-300 lg:block"
              >
                {visual.kind === "video" ? (
                  <LoopVideo src={visual.src} poster={visual.poster} width={visual.width} height={visual.height} label={visual.label} className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover/vis:scale-105" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- CDN still of a real run
                  <img src={visual.src} alt={visual.label} width={visual.width} height={visual.height} className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover/vis:scale-105" />
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" aria-hidden="true" />
                <span className="absolute inset-x-0 bottom-0 grid gap-1.5 p-4 text-white">
                  {active.id === "agents" ? <span className="w-fit rounded-full bg-signal px-2 py-0.5 text-[10.5px] font-semibold text-signal-ink">New</span> : null}
                  <span className="text-lg font-semibold leading-tight">{visual.title}</span>
                  <span className="text-[13px] leading-snug text-white/75">{visual.text}</span>
                  <span className="mt-1 flex items-center gap-1 text-[13px] font-medium text-signal">
                    {active.id === "agents" ? "Open the editor" : "Try it"} <ArrowRight className="size-3.5 transition-transform group-hover/vis:translate-x-0.5" aria-hidden="true" />
                  </span>
                </span>
              </Link>
            ) : null}
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-line bg-surface-2/60 px-5 py-3 text-sm">
            <span className="text-ink-3">Converters and quick edits are free and run in your browser, no sign-up.</span>
            <Link href="/tools" onClick={close} className="flex shrink-0 items-center gap-1 font-medium text-ink hover:text-signal-text">
              All features <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
