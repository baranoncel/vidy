"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { CheckoutButton } from "./CheckoutButton";

/**
 * On phones, once the recommended plan card has scrolled away, the plan
 * stays one tap away at the bottom of the screen.
 */
export function StickyPlanBar({ name, price, sku, watch }: { name: string; price: string; sku: string; watch: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const target = document.getElementById(watch);
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [watch]);

  return (
    <div
      aria-hidden={!show}
      inert={!show}
      className={cn(
        "fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-[18px] border border-line-strong bg-surface/95 p-2.5 pl-4 shadow-3 backdrop-blur-md transition-[transform,opacity] duration-300 sm:hidden",
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-[130%] opacity-0",
      )}
    >
      <span className="grid min-w-0 flex-1 leading-tight">
        <span className="truncate text-[14px] font-semibold">{name}</span>
        <span className="text-[12.5px] text-ink-3">{price}</span>
      </span>
      <CheckoutButton sku={sku} label={`Get ${name}`} variant="signal" size="md" />
    </div>
  );
}
