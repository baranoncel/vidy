"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { NavLink } from "./nav";

export function ToolsMenu({ groups }: { groups: { id: string; name: string; links: NavLink[] }[] }) {
  const [open, setOpen] = useState(false);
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
          className="z-50 max-h-[calc(100svh-5.5rem)] w-[min(72rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-feature border border-line bg-surface p-3 shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1"
        >
          <div className="grid gap-3 lg:grid-cols-[15rem_1fr]">
          <Link
            href="/tools/ai-video-editor"
            onClick={() => setOpen(false)}
            className="group relative hidden h-[24rem] self-start overflow-hidden rounded-panel bg-black lg:grid lg:content-end"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- CDN frame of the real editor demo */}
            <img src="https://cdn.vidy.ai/site/editor-demo/after.jpg" alt="" width={720}
              height={1280}
              className="absolute inset-0 size-full object-cover object-top opacity-80 transition-transform duration-500 group-hover:scale-105" />
            <span className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" aria-hidden="true" />
            <span className="relative grid gap-1.5 p-4 text-white">
              <span className="eyebrow text-signal">New</span>
              <span className="text-lg font-semibold leading-tight">AI video editor</span>
              <span className="text-[13px] text-white/70">Say the edit: cuts, captions and Reels from one sentence.</span>
              <span className="mt-1 flex items-center gap-1 text-[13px] font-medium text-signal">
                See it work <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </span>
          </Link>
          <div className="grid gap-x-2 gap-y-4 p-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {groups.map((g) => (
              <div key={g.id} className="grid content-start gap-0.5">
                <p className="eyebrow px-2 pb-1">{g.name}</p>
                {g.links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="rounded-[9px] px-2 py-1.5 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    {l.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
          </div>
          <div className="mt-1 flex items-center justify-between rounded-panel bg-surface-2 px-4 py-3 text-sm">
            <span className="text-ink-3">Converters and quick edits are free and run in your browser, no sign-up.</span>
            <Link href="/tools" onClick={() => setOpen(false)} className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              All features
            </Link>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
