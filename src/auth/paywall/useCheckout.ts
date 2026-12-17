"use client";

import { useCallback, useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import type { BillingOffers } from "@/app/api/billing/offers/route";
import { BILLING_CHANNEL } from "../billing-channel";

export type PaywallReason = "credits" | "upgrade" | "watermark" | "resolution" | "length";

export interface CreditsNeed {
  /** Computational credits the action needs; 0 when unknown (then any top-up counts). */
  required: number;
  /** Balance the server reported with its refusal, if it did. */
  balance?: number;
  /** Why the paywall opened; picks its headline. Defaults to "credits". */
  reason?: PaywallReason;
}

export type Phase = "loading" | "choose" | "waiting" | "done" | "error";

const POLL_MS = 3000;

async function fetchBalance(): Promise<number | null> {
  try {
    const res = await fetch("/api/coins/balance", { cache: "no-store" });
    if (!res.ok) return null;
    return ((await res.json()) as { balance: number }).balance;
  } catch {
    return null;
  }
}

/**
 * Loads what this user can buy, opens Stripe Checkout in a new tab, and
 * watches the balance until the purchase lands, so the page that asked
 * never reloads and loses its work.
 */
export function useCheckout(need: CreditsNeed | null, onSettle: (ok: boolean) => void) {
  const { mutate } = useSWRConfig();
  const [phase, setPhase] = useState<Phase>("loading");
  const [offers, setOffers] = useState<BillingOffers | null>(null);
  const [busySku, setBusySku] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [startBalance, setStartBalance] = useState<number | null>(null);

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

  const shortBy = need && need.required > 0 && startBalance !== null ? Math.max(0, need.required - startBalance) : null;

  return { phase, setPhase, offers, busySku, error, checkoutUrl, startBalance, shortBy, check, buy };
}
