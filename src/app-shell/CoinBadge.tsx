"use client";

import { Coins } from "lucide-react";
import Link from "next/link";
import { useCoinBalance } from "./useCoins";

export function CoinBadge() {
  const { balance } = useCoinBalance();
  return (
    <Link
      href="/app/billing"
      className="inline-flex h-9 items-center gap-2 rounded-control border border-line bg-surface px-3 text-sm shadow-1 transition-colors hover:border-line-strong"
      aria-label={balance === null ? "Computational credit balance" : `${balance.toLocaleString("en-US")} computational credits`}
    >
      <Coins className="size-4 text-ink-3" aria-hidden="true" />
      <span className="tabular font-medium">{balance === null ? "..." : balance.toLocaleString("en-US")}</span>
    </Link>
  );
}
