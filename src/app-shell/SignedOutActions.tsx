"use client";

import { useAuthGate } from "@/auth/AuthGate";
import { Button } from "@/ui/button";

/** Header actions for a visitor browsing the app without an account. */
export function SignedOutActions() {
  const { openAuth } = useAuthGate();
  return (
    <div className="flex items-center gap-1.5">
      <Button variant="ghost" size="sm" onClick={() => openAuth("login")} className="hidden sm:inline-flex">
        Sign in
      </Button>
      <Button variant="signal" size="sm" onClick={() => openAuth("register")}>
        Start free
      </Button>
    </div>
  );
}
