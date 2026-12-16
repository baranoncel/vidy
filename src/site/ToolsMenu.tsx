"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { NavLink } from "./nav";

export function ToolsMenu({ groups }: { groups: { id: string; name: string; links: NavLink[] }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger className="group inline-flex h-9 items-center gap-1 rounded-control px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink data-[state=open]:bg-surface-2 data-[state=open]:text-ink">
        Tools
        <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={10}
          className="z-50 w-[min(52rem,calc(100vw-2rem))] rounded-feature border border-line bg-surface p-3 shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1"
        >
          <div className="grid gap-x-2 gap-y-4 p-2 sm:grid-cols-2 md:grid-cols-3">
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
          <div className="mt-1 flex items-center justify-between rounded-panel bg-surface-2 px-4 py-3 text-sm">
            <span className="text-ink-3">Every tool works inside the editor too.</span>
            <Link href="/tools" onClick={() => setOpen(false)} className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              All tools
            </Link>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
