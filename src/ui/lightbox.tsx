"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowUpRight, ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { lightboxAttrs, type LightboxMedia } from "./lightbox-attrs";
import { VideoPlayer } from "@/ui/player/VideoPlayer";

export { lightboxAttrs, type LightboxMedia };

function readMedia(el: Element): LightboxMedia | null {
  const kind = el.getAttribute("data-lightbox");
  const src = el.getAttribute("data-lb-src");
  if ((kind !== "image" && kind !== "video") || !src) return null;
  return {
    kind,
    src,
    poster: el.getAttribute("data-lb-poster") ?? undefined,
    title: el.getAttribute("data-lb-title") ?? "",
    caption: el.getAttribute("data-lb-caption") ?? undefined,
    href: el.getAttribute("data-lb-href") ?? undefined,
    hrefLabel: el.getAttribute("data-lb-href-label") ?? undefined,
  };
}

/** The other items of the clicked one's gallery, without duplicates (a grid can show an item twice). */
function galleryOf(el: Element): LightboxMedia[] {
  const group = el.closest("[data-lightbox-group]");
  const nodes = group ? Array.from(group.querySelectorAll("[data-lightbox]")) : [el];
  const seen = new Set<string>();
  return nodes.flatMap((n) => {
    const m = readMedia(n);
    if (!m || seen.has(m.src)) return [];
    seen.add(m.src);
    return [m];
  });
}

/** Mount once. Opens for any click on an element with lightboxAttrs. */
export function MediaLightbox() {
  const [items, setItems] = useState<LightboxMedia[]>([]);
  const [index, setIndex] = useState(0);
  const open = items.length > 0;
  const current = items[index];

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = (e.target as Element | null)?.closest?.("[data-lightbox]");
      if (!el) return;
      const media = readMedia(el);
      if (!media) return;
      e.preventDefault();
      e.stopPropagation();
      const gallery = galleryOf(el);
      setItems(gallery);
      setIndex(Math.max(0, gallery.findIndex((m) => m.src === media.src)));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const step = useCallback((dir: 1 | -1) => setIndex((i) => (items.length ? (i + dir + items.length) % items.length : 0)), [items.length]);

  useEffect(() => {
    if (!open || items.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items.length, step]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && setItems([])}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={current?.caption ? "lightbox-caption" : undefined}
          className="fixed inset-0 z-[101] flex flex-col text-white outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setItems([]);
          }}
        >
          {current ? (
            <>
              <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
                <DialogPrimitive.Title className="min-w-0 flex-1 truncate text-sm font-medium text-white/85">{current.title}</DialogPrimitive.Title>
                {items.length > 1 ? (
                  <span className="font-mono text-[12px] tabular-nums text-white/50">
                    {index + 1} / {items.length}
                  </span>
                ) : null}
                <DialogPrimitive.Close
                  aria-label="Close"
                  className="grid size-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:bg-white/20"
                >
                  <X className="size-5" aria-hidden="true" />
                </DialogPrimitive.Close>
              </div>

              <div
                className="relative flex min-h-0 flex-1 items-center justify-center px-3 sm:px-16"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setItems([]);
                }}
              >
                {current.kind === "video" ? (
                  <VideoPlayer
                    key={current.src}
                    src={current.src}
                    poster={current.poster}
                    label={current.title}
                    autoPlay
                    loop
                    className="max-h-full max-w-full rounded-media shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)]"
                    videoClassName="max-h-[calc(100dvh-10rem)] w-auto max-w-full"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- full-size file of any shape, shown as is
                  <img key={current.src} src={current.src} alt={current.title} className="max-h-full max-w-full rounded-media object-contain shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)]" />
                )}
                {items.length > 1 ? (
                  <>
                    <NavButton side="left" onClick={() => step(-1)} />
                    <NavButton side="right" onClick={() => step(1)} />
                  </>
                ) : null}
              </div>

              <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 pb-5 pt-3 text-center">
                {current.caption ? (
                  <p id="lightbox-caption" className="line-clamp-2 max-w-[70ch] text-[13px] leading-relaxed text-white/65">
                    {current.caption}
                  </p>
                ) : null}
                {current.href ? (
                  <Link
                    href={current.href}
                    onClick={() => setItems([])}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-semibold text-black transition-transform active:scale-[0.97]"
                  >
                    {current.hrefLabel ?? "Open"} <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function NavButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous" : "Next"}
      className={cn(
        "absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20",
        side === "left" ? "left-2 sm:left-4" : "right-2 sm:right-4",
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}

/** A small round button that opens the viewer, for cards whose main click goes elsewhere. */
export function ExpandButton({ media, className }: { media: LightboxMedia; className?: string }) {
  return (
    <button
      type="button"
      {...lightboxAttrs(media)}
      aria-label={`View ${media.title} full screen`}
      className={cn(
        "grid size-8 place-items-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-md transition-[opacity,background-color] hover:bg-black/80 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100",
        className,
      )}
    >
      <Maximize2 className="size-3.5" aria-hidden="true" />
    </button>
  );
}
