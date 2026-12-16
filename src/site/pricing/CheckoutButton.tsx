"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/lib/auth-client";
import { Button, type ButtonProps } from "@/ui/button";
import { Spinner } from "@/ui/feedback";

interface CheckoutButtonProps extends Omit<ButtonProps, "onClick"> {
  sku: string;
  label: string;
}

/** Starts Stripe Checkout for a plan or top-up; sends signed-out visitors to sign up first. */
export function CheckoutButton({ sku, label, ...props }: CheckoutButtonProps) {
  const router = useRouter();
  const { data } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    if (!data?.user) {
      router.push(`/register?next=${encodeURIComponent(`/pricing?plan=${sku}`)}`);
      return;
    }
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
