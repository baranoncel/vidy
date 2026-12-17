"use client";

import { useState } from "react";
import { useAuthGate } from "@/auth/AuthGate";
import { Button, type ButtonProps } from "@/ui/button";
import { Spinner } from "@/ui/feedback";

interface CheckoutButtonProps extends Omit<ButtonProps, "onClick"> {
  sku: string;
  label: string;
}

/** Starts Stripe Checkout for a plan or top-up; a signed-out visitor signs up in place first, then goes straight on. */
export function CheckoutButton({ sku, label, ...props }: CheckoutButtonProps) {
  const { requireAuth } = useAuthGate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    if (!(await requireAuth("Create your free account to continue to secure checkout. It comes with 500 computational credits."))) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku }),
      });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error || "Checkout is unavailable right now.");
      window.location.assign(body.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout is unavailable right now.");
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-2">
      <Button onClick={start} disabled={busy} {...props}>
        {busy ? <Spinner /> : null}
        {label}
      </Button>
      {error ? (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
