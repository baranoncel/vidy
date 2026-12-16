"use client";

import Link from "next/link";
import { useSession } from "@/lib/auth-client";
import { Button } from "@/ui/button";

/**
 * The header is static HTML for crawlers and speed; this island swaps the
 * signed-out actions for "Open app" once the session is known.
 */
export function AccountActions({ compact = false }: { compact?: boolean }) {
  const { data, isPending } = useSession();
  if (!isPending && data?.user) {
    return (
      <Button asChild size={compact ? "sm" : "md"}>
        <Link href="/app">Open app</Link>
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      <Button asChild variant="ghost" size={compact ? "sm" : "md"} className={compact ? "" : "hidden sm:inline-flex"}>
        <Link href="/login">Sign in</Link>
      </Button>
      <Button asChild size={compact ? "sm" : "md"}>
        <Link href="/register">Start free</Link>
      </Button>
    </div>
  );
}
