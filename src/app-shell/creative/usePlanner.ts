"use client";

import { useCallback, useState } from "react";
import { useSWRConfig } from "swr";
import { useAuthGate } from "@/auth/AuthGate";

const SIGN_IN_REASON = "Create a free account to plan with AI. It comes with 500 computational credits.";

interface PlanBody<T> {
  plan?: T;
  error?: string;
  details?: { required?: number; balance?: number };
}

/**
 * Calls one of the planner routes. Asks the user to sign in first, and when the
 * balance is short opens the paywall in place, then sends the same request again.
 */
export function usePlanner<TInput, TPlan>(endpoint: string) {
  const { requireAuth, requireCredits } = useAuthGate();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plan = useCallback(
    async (input: TInput): Promise<TPlan | null> => {
      setError(null);
      if (!(await requireAuth(SIGN_IN_REASON))) return null;
      setBusy(true);
      try {
        const send = () => fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
        let res = await send();
        if (res.status === 401 && (await requireAuth("Your session ended. Sign in again."))) res = await send();
        let body = (await res.json().catch(() => ({}))) as PlanBody<TPlan>;
        if (res.status === 402 && (await requireCredits({ required: body.details?.required ?? 0, balance: body.details?.balance }))) {
          res = await send();
          body = (await res.json().catch(() => ({}))) as PlanBody<TPlan>;
        }
        if (!res.ok || !body.plan) {
          setError(res.status === 402 ? "Not enough computational credits for this step." : body.error || "Something went wrong. Try again.");
          return null;
        }
        return body.plan;
      } catch {
        setError("Network error. Check your connection and try again.");
        return null;
      } finally {
        setBusy(false);
        void mutate("/api/coins/balance");
      }
    },
    [endpoint, mutate, requireAuth, requireCredits],
  );

  return { plan, busy, error, clearError: () => setError(null) };
}
