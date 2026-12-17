"use client";

import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuthGate } from "@/auth/AuthGate";
import { cn } from "@/lib/utils";

const HIDE_KEY = "vidy.launch-offer-hidden-until";
const HIDE_DAYS = 3;

interface PromoBannerProps {
  /** How far today's launch prices are below the regular prices, in whole percent (rounded down). */
  discount: number;
  /** The cheapest plan's launch price and regular price, formatted. */
  fromPrice: string;
  fromRegular: string;
  /** "paywall" opens the plans in place (inside the app); "link" goes to the pricing page. */
  action: "paywall" | "link";
}

/**
 * The strip at the very top: launch prices, the discount in one bold line,
 * and one click to the plans. Closing it hides it for a few days.
 */
export function PromoBanner({ discount, fromPrice, fromRegular, action }: PromoBannerProps) {
  const { openPaywall } = useAuthGate();
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const until = Number(window.localStorage.getItem(HIDE_KEY) ?? 0);
    // Reads the visitor's choice from the last visit, which the server cannot know.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (until > Date.now()) setHidden(true);
  }, []);

  if (hidden) return null;

  const close = () => {
    window.localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 86_400_000));
    setHidden(true);
  };

  const content = (
    <>
      <span className="hidden rounded-full bg-signal-ink px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-signal sm:inline">Launch prices</span>
      <span className="text-[15px] font-black uppercase leading-none tracking-[-0.02em] sm:text-[17px]">{discount}% off every plan</span>
      <span className="hidden items-baseline gap-1.5 text-[13.5px] font-semibold md:inline-flex">
        from <s className="opacity-55">{fromRegular}</s> <span className="font-black">{fromPrice}</span> a month
      </span>
      <span className="hidden text-[13px] font-medium opacity-75 lg:inline">Prices go up after launch.</span>
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-signal-ink px-3 py-1.5 text-[12.5px] font-bold text-signal transition-transform group-hover:scale-[1.03] sm:px-3.5">
        Get {discount}% off <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </>
  );
  const inner = "group flex min-w-0 flex-1 items-center justify-center gap-3 sm:gap-4";

  return (
    <div role="region" aria-label="Launch offer" className={cn("relative z-50 flex items-center bg-signal px-10 py-2 text-signal-ink")}>
      {action === "paywall" ? (
        <button type="button" onClick={() => openPaywall("upgrade")} className={inner}>
          {content}
        </button>
      ) : (
        <Link href="/pricing#plans" className={inner}>
          {content}
        </Link>
      )}
      <button type="button" onClick={close} aria-label="Hide this offer" className="absolute right-2 grid size-7 place-items-center rounded-full text-signal-ink/70 hover:bg-signal-ink/10 hover:text-signal-ink">
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
