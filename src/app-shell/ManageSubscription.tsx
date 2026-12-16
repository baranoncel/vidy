"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { Button } from "@/ui/button";
import { Spinner } from "@/ui/feedback";

/** Opens the Stripe customer portal, where the subscription is changed or cancelled and invoices live. */
export function ManageSubscription() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error || "Billing is unavailable right now.");
      window.location.assign(body.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Billing is unavailable right now.");
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-2">
      <Button variant="outline" onClick={open} disabled={busy}>
        {busy ? <Spinner /> : <ExternalLink />}
        Manage subscription and invoices
      </Button>
      {error ? (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
