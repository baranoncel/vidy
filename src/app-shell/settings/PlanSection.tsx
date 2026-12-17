"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import type { BillingOffers } from "@/app/api/billing/offers/route";
import { useAuthGate } from "@/auth/AuthGate";
import { Button } from "@/ui/button";
import { Spinner } from "@/ui/feedback";
import { FormStatus, SectionHeading, SettingsBlock } from "./SettingsDialog";

const fetchOffers = async (key: string): Promise<BillingOffers> => {
  const res = await fetch(key, { cache: "no-store" });
  if (!res.ok) throw new Error("offers");
  return res.json();
};

export function PlanSection({ onClose }: { onClose: () => void }) {
  const { data, error, isLoading } = useSWR("/api/billing/offers", fetchOffers);
  const { requireCredits } = useAuthGate();
  const [opening, setOpening] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const subscribed = !!data && data.plan.id !== "free";

  /** Stripe's customer portal: cancel, change card, invoices. */
  const manage = async () => {
    setOpening(true);
    setStatus(null);
    const res = await fetch("/api/stripe/portal", { method: "POST" }).catch(() => null);
    const body = res ? ((await res.json().catch(() => ({}))) as { url?: string }) : {};
    if (body.url) {
      window.location.assign(body.url);
      return;
    }
    setOpening(false);
    setStatus({ ok: false, text: "The subscription page could not open. Try again from Plan and billing." });
  };

  const topUp = () => {
    // The credits window is its own dialog: close this one first so focus is not trapped twice.
    onClose();
    void requireCredits({ required: 0 });
  };

  return (
    <div className="grid gap-5">
      <SectionHeading title="Plan and credits" description="Your plan and the computational credits you have to spend." />
      {isLoading ? (
        <Spinner />
      ) : error || !data ? (
        <p role="alert" className="text-[13.5px] text-danger">
          Your plan could not be loaded. Close this window and try again.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1 rounded-panel border border-line bg-surface-2/40 p-5">
              <p className="text-[12.5px] text-ink-3">Plan</p>
              <p className="text-[22px] font-semibold tracking-tight">{data.plan.name}</p>
            </div>
            <div className="grid gap-1 rounded-panel border border-signal/30 bg-signal/[0.06] p-5">
              <p className="text-[12.5px] text-ink-3">Computational credits</p>
              <p className="tabular text-[22px] font-semibold tracking-tight">{data.balance.toLocaleString("en-US")}</p>
            </div>
          </div>
          <SettingsBlock
            title={subscribed ? "Your subscription" : "Get more computational credits"}
            description={
              subscribed
                ? "Change your card, see invoices or cancel in Stripe's secure portal. Credits you already have stay in your account."
                : "Pick a monthly plan in place and keep working where you are. Payment runs through Stripe."
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              {subscribed ? (
                <Button type="button" size="sm" disabled={opening} onClick={() => void manage()}>
                  {opening ? "Opening..." : "Manage subscription"}
                </Button>
              ) : null}
              <Button type="button" size="sm" variant={subscribed ? "outline" : "signal"} onClick={topUp}>
                {subscribed ? "Buy more computational credits" : "See plans"}
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href="/app/billing" onClick={onClose}>
                  Billing history and details
                </Link>
              </Button>
            </div>
            <FormStatus status={status} />
          </SettingsBlock>
        </>
      )}
    </div>
  );
}
