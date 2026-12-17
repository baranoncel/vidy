"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ModelMark } from "@/ui/model-mark";

const TRIGGER =
  "group inline-flex h-9 items-center gap-1 rounded-control px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink data-[state=open]:bg-surface-2 data-[state=open]:text-ink";

function Menu({ label, children, width = "min(60rem,calc(100vw-2rem))" }: { label: string; children: (close: () => void) => ReactNode; width?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger className={TRIGGER}>
        {label}
        <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={10}
          collisionPadding={16}
          style={{ width }}
          className="z-50 rounded-feature border border-line bg-surface p-3 shadow-3 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1"
        >
          {children(() => setOpen(false))}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export interface MenuModel {
  slug: string;
  family: string;
  label: string;
  inputs: string;
}

export function ModelsMenu({ video, image }: { video: MenuModel[]; image: MenuModel[] }) {
  return (
    <Menu label="Models">
      {(close) => (
        <>
          <div className="grid gap-4 p-2 md:grid-cols-[2fr_1fr]">
            {[
              { name: "Video models", list: video, cols: "sm:grid-cols-2" },
              { name: "Image models", list: image, cols: "" },
            ].map((g) => (
              <div key={g.name} className="grid content-start gap-1">
                <p className="eyebrow px-2 pb-1">{g.name}</p>
                <ul className={`grid gap-0.5 ${g.cols}`}>
                  {g.list.map((m) => (
                    <li key={m.slug}>
                      <Link href={`/models/${m.slug}`} onClick={close} className="flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-surface-2">
                        <ModelMark slug={m.family} className="size-7" />
                        <span className="grid min-w-0">
                          <span className="truncate text-sm font-medium">{m.label}</span>
                          <span className="truncate text-[11.5px] text-ink-3">{m.inputs}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-1 flex items-center justify-between rounded-panel bg-surface-2 px-4 py-3 text-sm">
            <span className="text-ink-3">Pick a model and the generator shows the inputs it takes.</span>
            <Link href="/models" onClick={close} className="inline-flex items-center gap-1 font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              All models <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </>
      )}
    </Menu>
  );
}

export interface MenuCategory {
  id: string;
  name: string;
  count: number;
}

export function TemplatesMenu({ categories, total, feature }: { categories: MenuCategory[]; total: number; feature: { href: string; image: string; title: string } | null }) {
  return (
    <Menu label="Templates">
      {(close) => (
        <div className="grid gap-3 lg:grid-cols-[15rem_1fr]">
          {feature ? (
            <Link href={feature.href} onClick={close} className="group relative hidden overflow-hidden rounded-panel bg-black lg:grid lg:min-h-[20rem] lg:content-end">
              {/* eslint-disable-next-line @next/next/no-img-element -- CDN still */}
              <img src={feature.image} alt="" className="absolute inset-0 size-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105" />
              <span className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" aria-hidden="true" />
              <span className="relative grid gap-1 p-4 text-white">
                <span className="eyebrow text-signal">Bring your product</span>
                <span className="text-lg font-semibold leading-tight">{feature.title}</span>
                <span className="text-[13px] text-white/70">Add your product and creator, or pick ready-made ones.</span>
              </span>
            </Link>
          ) : null}
          <div className="grid content-start gap-2 p-2">
            <ul className="grid gap-x-2 gap-y-0.5 sm:grid-cols-2 md:grid-cols-3">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link href={`/templates/category/${c.id}`} onClick={close} className="flex items-baseline justify-between gap-2 rounded-[9px] px-2 py-1.5 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
                    {c.name}
                    <span className="tabular text-[11.5px] text-ink-3">{c.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/templates" onClick={close} className="mt-1 inline-flex w-fit items-center gap-1 px-2 text-sm font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              All {total} templates <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </Menu>
  );
}
