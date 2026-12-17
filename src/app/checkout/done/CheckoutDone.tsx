"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BILLING_CHANNEL } from "@/auth/billing-channel";
import { LogoMark } from "@/ui/logo";

/** The end of a checkout opened from the in-app dialog: tell the tab that opened it, then close. */
export function CheckoutDone({ success }: { success: boolean }) {
  useEffect(() => {
    try {
      const channel = new BroadcastChannel(BILLING_CHANNEL);
      channel.postMessage({ type: success ? "checkout-success" : "checkout-cancelled" });
      channel.close();
    } catch {
      // No BroadcastChannel: the original tab still sees the new balance by polling.
    }
    const timer = setTimeout(() => window.close(), 1200);
    return () => clearTimeout(timer);
  }, [success]);

  return (
    <main className="grid min-h-dvh place-items-center bg-paper p-6 text-ink">
      <div className="grid max-w-sm justify-items-center gap-4 text-center">
        <LogoMark className="size-10" />
        <h1 className="h3">{success ? "Payment received" : "Checkout cancelled"}</h1>
        <p className="text-sm text-ink-2">
          {success
            ? "Your computational credits are being added. Go back to your Vidy tab: it carries on where you left off."
            : "Nothing was charged. Go back to your Vidy tab to carry on."}
        </p>
        <Link href="/app/billing" className="text-sm font-medium underline underline-offset-4">
          Open billing
        </Link>
      </div>
    </main>
  );
}
