"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { NavLink } from "./nav";

interface MobileNavProps {
  groups: { id: string; name: string; links: NavLink[] }[];
  primary: NavLink[];
}

export function MobileNav({ groups, primary }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        className="grid size-9 place-items-center rounded-control text-ink-2 hover:bg-surface-2 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-[min(22rem,100vw)] flex-col gap-6 overflow-y-auto border-l border-line bg-paper p-6 shadow-3 data-[state=open]:animate-in data-[state=open]:slide-in-from-right">
          <div className="flex items-center justify-between">
            <DialogPrimitive.Title className="eyebrow">Menu</DialogPrimitive.Title>
            <DialogPrimitive.Close className="grid size-9 place-items-center rounded-control hover:bg-surface-2" aria-label="Close menu">
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>
          <nav aria-label="Mobile" className="grid gap-6">
            <ul className="grid gap-1">
              {primary.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-control px-2 py-2 text-lg font-medium hover:bg-surface-2">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            {groups.map((g) => (
              <div key={g.id} className="grid gap-1">
                <p className="eyebrow px-2">{g.name}</p>
                <ul>
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-control px-2 py-1.5 text-[15px] text-ink-2 hover:bg-surface-2 hover:text-ink">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
