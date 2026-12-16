"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

const COPIED_MS = 1600;

/** Copies the template prompt; says so in place, and announces it to screen readers. */
export function CopyPrompt({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), COPIED_MS);
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-8 items-center gap-1.5 rounded-control border border-white/15 px-3 text-[13px] font-medium text-white/80 transition-colors hover:border-white/40 hover:text-white active:scale-[0.98]"
    >
      {state === "copied" ? <Check className="size-3.5 text-signal" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Select and copy" : "Copy prompt"}</span>
    </button>
  );
}
