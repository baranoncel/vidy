"use client";

import { ArrowRight, BadgePercent, Check } from "lucide-react";
import Link from "next/link";
import { useAuthGate } from "@/auth/AuthGate";
import { useCoinBalance } from "./useCoins";

interface UpgradeCardProps {
  /** null for a visitor without an account. */
  plan: { id: string; name: string } | null;
  /** The cheapest plan's monthly price, e.g. "$9". */
  fromPrice: string;
  /** The cheapest plan's regular price, before the launch discount. */
  fromRegular: string;
  /** How far launch prices are below regular prices, in whole percent. */
  discount: number;
}

const SIGNUP_CREDITS = 500;

/** The bottom of the side menu: where you stand, and the one button that moves you up. */
export function UpgradeCard({ plan, fromPrice, fromRegular, discount }: UpgradeCardProps) {
  const { openPaywall, openAuth } = useAuthGate();
  const { balance } = useCoinBalance(plan !== null);
  const free = !plan || plan.id === "free";

  if (!plan) {
    return (
      <div className="glow-signal grid gap-3 rounded-[18px] bg-surface p-4">
        <p className="text-[15px] font-semibold leading-tight">Try Vidy free</p>
        <p className="text-[12.5px] leading-snug text-ink-3">{SIGNUP_CREDITS} computational credits when you create an account. No card needed.</p>
        <button type="button" onClick={() => openAuth("register")} className="shine flex h-10 items-center justify-center gap-1.5 rounded-[12px] bg-signal text-[14px] font-bold text-signal-ink">
          Start free <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (!free) {
    return (
      <div className="grid gap-3 rounded-[18px] border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-semibold">{plan.name} plan</span>
          <Link href="/app/billing" className="text-[12px] text-ink-3 hover:text-ink">
            Manage
          </Link>
        </div>
        <p className="tabular text-[12.5px] text-ink-3">{balance === null ? "..." : `${balance.toLocaleString("en-US")} computational credits`}</p>
        <button type="button" onClick={() => openPaywall("credits")} className="flex h-9 items-center justify-center gap-1.5 rounded-[12px] border border-line-strong text-[13px] font-semibold hover:bg-surface-2">
          Add computational credits
        </button>
      </div>
    );
  }

  return (
    <div className="surface-editor glow-signal relative grid gap-3 overflow-hidden rounded-[18px] bg-paper p-4 text-ink">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 size-32 rounded-full bg-signal/30 blur-2xl" />
      <div className="relative flex items-center justify-between gap-2">
        <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/80">Free plan</span>
        <span className="tabular text-[12px] text-white/60">{balance === null ? "" : `${balance.toLocaleString("en-US")} computational credits`}</span>
      </div>
      <p className="relative grid leading-none">
        <span className="text-[34px] font-black uppercase tracking-[-0.04em] text-signal">{discount}% off</span>
        <span className="mt-1 text-[14px] font-bold uppercase tracking-[-0.01em]">On every plan</span>
      </p>
      <ul className="relative grid gap-1 text-[12.5px] text-white/80">
        <li className="flex items-center gap-1.5">
          <Check className="size-3.5 text-signal" aria-hidden="true" /> No watermark, up to 4K
        </li>
        <li className="flex items-center gap-1.5">
          <Check className="size-3.5 text-signal" aria-hidden="true" /> Credits every month
        </li>
      </ul>
      <button type="button" onClick={() => openPaywall("upgrade")} className="shine relative flex h-11 items-center justify-center gap-1.5 rounded-[12px] bg-signal text-[14.5px] font-bold text-signal-ink shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--signal)_90%,transparent)]">
        <BadgePercent className="size-[18px]" aria-hidden="true" /> Get {discount}% off
      </button>
      <p className="relative text-center text-[12px] text-white/70">
        From <s className="text-white/45">{fromRegular}</s> <span className="font-bold text-white">{fromPrice}</span> a month. Prices go up after launch.
      </p>
    </div>
  );
}
