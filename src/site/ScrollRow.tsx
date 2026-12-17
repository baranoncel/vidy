"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Pixels of slack before an edge counts as reached. */
const EDGE = 4;

/**
 * A horizontal list that scrolls when it does not fit. An arrow and a fade
 * appear on each side that has more items, so people can see there is more.
 */
export function ScrollRow({ children, className, label }: { children: ReactNode; className?: string; label: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setMore({ left: el.scrollLeft > EDGE, right: el.scrollLeft + el.clientWidth < el.scrollWidth - EDGE });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [measure]);

  const step = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.7, behavior: "smooth" });

  return (
    <div className={cn("relative flex items-center", className)}>
      <ul ref={ref} className="hide-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scroll-smooth">
        {children}
      </ul>
      {more.left ? (
        <div className="pointer-events-none absolute inset-y-0 left-0 flex w-20 items-center bg-gradient-to-r from-paper via-paper/90 to-transparent">
          <button type="button" onClick={() => step(-1)} aria-label={`Show previous ${label}`} className="pointer-events-auto grid size-7 place-items-center rounded-full border border-line bg-surface text-ink-2 shadow-1 transition-colors hover:text-ink">
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
      {more.right ? (
        <div className="pointer-events-none absolute inset-y-0 right-0 flex w-20 items-center justify-end bg-gradient-to-l from-paper via-paper/90 to-transparent">
          <button type="button" onClick={() => step(1)} aria-label={`Show more ${label}`} className="pointer-events-auto grid size-7 place-items-center rounded-full border border-line bg-surface text-ink-2 shadow-1 transition-colors hover:text-ink">
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
