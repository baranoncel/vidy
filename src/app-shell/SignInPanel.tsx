"use client";

import { useAuthGate } from "@/auth/AuthGate";
import { Button } from "@/ui/button";

interface SignInPanelProps {
  title: string;
  text: string;
}

/** Stands in for a page's private content while the visitor is signed out. */
export function SignInPanel({ title, text }: SignInPanelProps) {
  const { openAuth } = useAuthGate();
  return (
    <section className="grid max-w-xl justify-items-start gap-4 rounded-feature border border-line bg-surface p-8">
      <h2 className="h3">{title}</h2>
      <p className="text-ink-2">{text}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="signal" onClick={() => openAuth("register")}>
          Create a free account
        </Button>
        <Button variant="ghost" onClick={() => openAuth("login")}>
          Sign in
        </Button>
      </div>
    </section>
  );
}
