"use client";

import { Check, ExternalLink, Lock, RotateCcw, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { formatPrice } from "@/lib/plans";
import { Button } from "@/ui/button";
import { Spinner } from "@/ui/feedback";
import { Dialog, DialogContent } from "@/ui/overlays";
import { PaywallVisual, paywallHeadline } from "./PaywallVisual";
import { PlanPicker } from "./PlanPicker";
import { useCheckout, type CreditsNeed } from "./useCheckout";

const coins = (n: number) => n.toLocaleString("en-US");

interface PaywallDialogProps {
  need: CreditsNeed | null;
  /** Called once: true when the purchase arrived, false when the dialog is closed first. */
  onSettle: (ok: boolean) => void;
}

/**
 * The paywall: plans (or packs for subscribers) bought in place. Checkout
 * opens in a new tab, this dialog watches for the purchase, and whatever
 * asked for it carries on without a reload, so no work is lost.
 */
export function PaywallDialog({ need, onSettle }: PaywallDialogProps) {
  const { phase, setPhase, offers, busySku, error, checkoutUrl, startBalance, shortBy, check, buy } = useCheckout(need, onSettle);
  const [picked, setPicked] = useState<string | null>(null);
  const reason = need?.reason ?? "credits";
  const head = paywallHeadline(reason);
  const featured = offers?.plans.find((p) => p.featured)?.sku ?? offers?.plans[0]?.sku ?? "";
  const fits = offers?.plans.find((p) => p.sku === featured && (shortBy === null || p.monthlyCoins >= shortBy))?.sku;
  const selected = picked ?? fits ?? offers?.plans.find((p) => shortBy === null || p.monthlyCoins >= shortBy)?.sku ?? featured;

  const onOpenChange = (next: boolean) => {
    if (!next && phase !== "done") {
      setPicked(null);
      onSettle(false);
    }
  };

  return (
    <Dialog open={need !== null} onOpenChange={onOpenChange}>
      <DialogContent title={head.title} hideTitle className="max-w-[60rem] gap-0 overflow-hidden p-0 lg:grid lg:grid-cols-[0.9fr_1.1fr]">
        <PaywallVisual reason={reason} />
        <div className="grid max-h-[88dvh] content-start gap-5 overflow-y-auto p-6 sm:p-7">
          <div className="grid gap-1.5 lg:hidden">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-signal-text">Vidy plans</p>
            <h2 className="display text-balance text-[1.9rem] leading-[0.95]">{phase === "done" ? "You're all set" : head.title}</h2>
          </div>
          <div className="grid gap-1">
            <p className="text-[15px] font-semibold">{phase === "done" ? "Purchase complete" : offers?.plans.length ? "Choose your plan" : "Add computational credits"}</p>
            {need && need.required > 0 && startBalance !== null && phase !== "done" ? (
              <p className="text-[13px] text-ink-3">
                This needs about {coins(need.required)} computational credits and you have {coins(startBalance)}. It carries on by itself once you pay.
              </p>
            ) : null}
          </div>

          {phase === "loading" ? (
            <p className="flex items-center gap-2 text-sm text-ink-3">
              <Spinner /> Loading plans...
            </p>
          ) : phase === "error" ? (
            <p role="alert" className="text-sm text-danger">
              The plans could not load. Check your connection and try again.
            </p>
          ) : phase === "done" ? (
            <p className="flex items-center gap-2 text-sm font-medium text-success">
              <Check className="size-4" aria-hidden="true" /> Computational credits added. Carrying on where you left off.
            </p>
          ) : phase === "waiting" ? (
            <div className="grid gap-4 rounded-[16px] border border-line bg-surface p-4">
              <p className="flex items-center gap-2.5 text-sm">
                <Spinner /> Finish checkout in the new tab. This page continues when your purchase arrives.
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
          ) : offers?.plans.length ? (
            <PlanPicker plans={offers.plans} selected={selected} onSelect={setPicked} onBuy={(sku) => void buy(sku)} busy={busySku !== null} shortBy={shortBy} />
          ) : offers?.topUps.length ? (
            <ul className="grid gap-2.5 sm:grid-cols-3">
              {offers.topUps.map((t) => {
                const short = shortBy !== null && t.coinAmount < shortBy;
                return (
                  <li key={t.sku} className="grid content-start gap-3 rounded-[16px] border border-line bg-surface p-4">
                    <span className="tabular text-[24px] font-bold tracking-[-0.03em]">{coins(t.coinAmount)}</span>
                    <span className="-mt-2 text-[12px] text-ink-3">computational credits, one time</span>
                    <Button variant="signal" size="sm" className="shine" disabled={busySku !== null || short} onClick={() => void buy(t.sku)}>
                      {busySku === t.sku ? <Spinner /> : null} Buy for {formatPrice(t.priceUsdCents)}
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : offers ? (
            <p className="text-sm text-ink-3">Nothing to buy here right now. Manage your plan from the billing page.</p>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}

          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-ink-3">
            <li className="flex items-center gap-1.5">
              <Lock className="size-3.5" aria-hidden="true" /> Secure checkout with Stripe
            </li>
            <li className="flex items-center gap-1.5">
              <RotateCcw className="size-3.5" aria-hidden="true" /> Failed runs refunded
            </li>
            <li className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" aria-hidden="true" /> Cancel any time
            </li>
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
