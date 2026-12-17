"use client";

import { MailCheck } from "lucide-react";
import { useState } from "react";
import { authClient, useSession } from "@/lib/auth-client";
import { SIGNUP_BONUS_LABEL } from "@/lib/signup-copy";

/**
 * Email signups get their starter computational credits once the address is
 * confirmed (Google accounts are confirmed already). Until then this bar says
 * so in plain words and can send the link again.
 */
export function VerifyEmailBar({ bonusPending }: { bonusPending: boolean }) {
  const { data } = useSession();
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const user = data?.user;
  // Accounts that already have their credits (made before verification was
  // required) are not promised them again.
  if (!user || user.emailVerified || !bonusPending) return null;

  const resend = async () => {
    setState("sending");
    const res = await authClient.sendVerificationEmail({ email: user.email, callbackURL: window.location.pathname });
    setState(res.error ? "error" : "sent");
  };

  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-signal/30 bg-signal/10 px-4 py-2.5 text-[13.5px] lg:px-8">
      <MailCheck className="size-4 shrink-0 text-signal-text" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">Confirm your email to get your {SIGNUP_BONUS_LABEL}.</span>{" "}
        <span className="text-ink-2">We sent a link to {user.email}.</span>
      </p>
      <button
        type="button"
        onClick={() => void resend()}
        disabled={state === "sending" || state === "sent"}
        className="h-8 rounded-[8px] bg-ink px-3 text-[13px] font-semibold text-ink-inverse transition-colors hover:bg-ink-2 disabled:opacity-60"
      >
        {state === "sending" ? "Sending..." : state === "sent" ? "Sent, check your inbox" : state === "error" ? "Try again" : "Send the link again"}
      </button>
    </div>
  );
}
