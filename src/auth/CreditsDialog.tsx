"use client";

import { Check, ExternalLink } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import type { BillingOffers } from "@/app/api/billing/offers/route";
import { formatPrice } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Spinner } from "@/ui/feedback";
import { Dialog, DialogContent } from "@/ui/overlays";
import { BILLING_CHANNEL } from "./billing-channel";

export interface CreditsNeed {
  /** Computational credits the action needs; 0 when unknown (then any top-up counts). */
  required: number;
  /** Balance the server reported with its refusal, if it did. */
  balance?: number;
}

type Phase = "loading" | "choose" | "waiting" | "done" | "error";

const POLL_MS = 3000;
const coins = (n: number) => n.toLocaleString("en-US");

async function fetchBalance(): Promise<number | null> {
  try {
    const res = await fetch("/api/coins/balance", { cache: "no-store" });
    if (!res.ok) return null;
    return ((await res.json()) as { balance: number }).balance;
  } catch {
    return null;
  }
}

interface CreditsDialogProps {
  need: CreditsNeed | null;
  /** Called once: true when the balance now covers the need, false when the dialog is closed first. */
  onSettle: (ok: boolean) => void;
}

/**
 * "Not enough computational credits", handled in place: the plans or packs
 * open Stripe Checkout in a new tab, this dialog watches the balance, and the
 * caller retries the action that was refused as soon as the credits arrive.
 * Nothing on the page is reloaded, so work in progress is kept.
 */
export function CreditsDialog({ need, onSettle }: CreditsDialogProps) {
  const { mutate } = useSWRConfig();
  const [phase, setPhase] = useState<Phase>("loading");
  const [offers, setOffers] = useState<BillingOffers | null>(null);
  const [busySku, setBusySku] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [startBalance, setStartBalance] = useState<number | null>(null);
  const open = need !== null;

  const covered = useCallback(
    (balance: number) => (need && need.required > 0 ? balance >= need.required : balance > (startBalance ?? Infinity)),
    [need, startBalance],
  );

  // A new request: load what can be offered.
  useEffect(() => {
    if (!need) return;
    let cancelled = false;
    // Resets the dialog for this request before the offers arrive.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhase("loading");
    setError(null);
    setCheckoutUrl(null);
    void (async () => {
      try {
        const res = await fetch("/api/billing/offers", { cache: "no-store" });
        if (!res.ok) throw new Error();
        const body = (await res.json()) as BillingOffers;
        if (cancelled) return;
        setStartBalance(need.balance ?? body.balance);
        setOffers(body);
        setPhase("choose");
      } catch {
        if (!cancelled) setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [need]);

  const check = useCallback(async () => {
    const balance = await fetchBalance();
    if (balance === null || !covered(balance)) return false;
    setPhase("done");
    void mutate("/api/coins/balance");
    return true;
  }, [covered, mutate]);

  // While checkout is open in the other tab: poll, and check at once when it reports back or this tab regains focus.
  useEffect(() => {
    if (phase !== "waiting") return;
    const timer = setInterval(() => void check(), POLL_MS);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(BILLING_CHANNEL);
      channel.onmessage = () => void check();
    } catch {
      channel = null;
    }
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      channel?.close();
    };
  }, [phase, check]);

  // Paid: show the confirmation for a moment, then hand control back to the action.
  useEffect(() => {
    if (phase !== "done") return;
    const timer = setTimeout(() => onSettle(true), 900);
    return () => clearTimeout(timer);
  }, [phase, onSettle]);

  const buy = async (sku: string) => {
    setError(null);
    setBusySku(sku);
    // Opened now, inside the click, so the browser does not block it; pointed at Stripe once the session exists.
    const tab = window.open("about:blank", "_blank");
    try {
      const res = await fetch("/api/stripe/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sku, popup: true }) });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error || "Checkout is unavailable right now.");
      setCheckoutUrl(body.url);
      if (tab) tab.location.href = body.url;
      setPhase("waiting");
    } catch (err) {
      tab?.close();
      setError(err instanceof Error ? err.message : "Checkout is unavailable right now.");
    } finally {
      setBusySku(null);
    }
  };

  const onOpenChange = (next: boolean) => {
    if (!next && phase !== "done") onSettle(false);
  };

  const shortBy = need && need.required > 0 && startBalance !== null ? Math.max(0, need.required - startBalance) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Top up computational credits" hideTitle className="max-w-2xl gap-0 overflow-hidden p-0">
        <div className="relative grid gap-2 border-b border-line px-7 pb-6 pt-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-signal/15 blur-3xl" />
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-signal-text">Keep going</p>
          <h2 className="h3 text-balance">{phase === "done" ? "Computational credits added" : "Top up to finish this"}</h2>
          <p className="text-sm text-ink-2">
            {phase === "done"
              ? "Carrying on where you left off."
              : need && need.required > 0
                ? `This needs about ${coins(need.required)} computational credits${startBalance !== null ? ` and you have ${coins(startBalance)}` : ""}. Everything on this page stays as it is; it carries on by itself once you pay.`
                : "Everything on this page stays as it is; it carries on by itself once you pay."}
          </p>
        </div>

        <div className="grid gap-4 px-7 py-6">
          {phase === "loading" ? (
            <p className="flex items-center gap-2 text-sm text-ink-3">
              <Spinner /> Loading options...
            </p>
          ) : phase === "error" ? (
            <p role="alert" className="text-sm text-danger">
              The options could not load. Check your connection and try again.
            </p>
          ) : phase === "done" ? (
            <p className="flex items-center gap-2 text-sm font-medium text-success">
              <Check className="size-4" aria-hidden="true" /> Done
            </p>
          ) : phase === "waiting" ? (
            <div className="grid gap-4">
              <p className="flex items-center gap-2.5 text-sm">
                <Spinner /> Finish checkout in the new tab. This page continues when your computational credits arrive.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => void check()}>
                  I have paid, check now
                </Button>
                {checkoutUrl ? (
                  <a href={checkoutUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-sm text-ink-2 hover:text-ink">
                    Reopen checkout <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                ) : null}
                <Button variant="ghost" size="sm" onClick={() => setPhase("choose")}>
                  Pick another option
                </Button>
              </div>
            </div>
          ) : offers ? (
            <>
              {offers.plans.length ? (
                <ul className="grid gap-3 sm:grid-cols-3">
                  {offers.plans.map((p) => {
                    const covers = shortBy === null || p.monthlyCoins >= shortBy;
                    const featured = p.sku === "sub_creator";
                    return (
                      <li key={p.sku} className={cn("relative grid content-start gap-3 rounded-panel border bg-surface-2/50 p-4", featured ? "border-signal/60 shadow-[0_0_0_3px_color-mix(in_oklab,var(--signal)_14%,transparent)]" : "border-line")}>
                        {featured ? <span className="absolute -top-2.5 left-4 rounded-full bg-signal px-2 py-0.5 text-[10.5px] font-semibold text-signal-ink">Recommended</span> : null}
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold">{p.name}</span>
                          <span className="tabular text-sm text-ink-2">{formatPrice(p.priceUsdCents)}/mo</span>
                        </span>
                        <span className="tabular text-2xl font-semibold tracking-[-0.03em]">{coins(p.monthlyCoins)}</span>
                        <span className="-mt-2 text-[12px] text-ink-3">computational credits a month</span>
                        <Button variant={featured ? "signal" : "outline"} size="sm" disabled={busySku !== null || !covers} onClick={() => void buy(p.sku)} title={covers ? undefined : "Not enough for this run"}>
                          {busySku === p.sku ? <Spinner /> : null} Choose {p.name}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              {offers.topUps.length ? (
                <ul className="grid gap-3 sm:grid-cols-3">
                  {offers.topUps.map((t) => (
                    <li key={t.sku} className="grid content-start gap-3 rounded-panel border border-line bg-surface-2/50 p-4">
                      <span className="tabular text-2xl font-semibold tracking-[-0.03em]">{coins(t.coinAmount)}</span>
                      <span className="-mt-2 text-[12px] text-ink-3">computational credits, one time</span>
                      <Button variant="outline" size="sm" disabled={busySku !== null || (shortBy !== null && t.coinAmount < shortBy)} onClick={() => void buy(t.sku)}>
                        {busySku === t.sku ? <Spinner /> : null} Buy for {formatPrice(t.priceUsdCents)}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {!offers.plans.length && !offers.topUps.length ? <p className="text-sm text-ink-3">No top-ups are available right now. Manage your plan from the billing page.</p> : null}
              <p className="text-[12px] text-ink-3">Checkout opens in a new tab with Stripe. 1 computational credit is $0.001; failed runs are refunded.</p>
            </>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
