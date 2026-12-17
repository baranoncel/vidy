"use client";

import { useSession } from "@/lib/auth-client";
import { AuthGateProvider } from "./AuthGate";

/**
 * The in-place sign-in window for public, cacheable pages: the session is read
 * in the browser instead of on the server, so the page stays static. The
 * provider mounts again once the session is known (the key), and from then on
 * tracks sign-in itself.
 */
export function PublicAuthGate({ googleEnabled, children }: { googleEnabled: boolean; children: React.ReactNode }) {
  const { data, isPending } = useSession();
  return (
    <AuthGateProvider key={isPending ? "pending" : "ready"} signedIn={!!data?.user} googleEnabled={googleEnabled}>
      {children}
    </AuthGateProvider>
  );
}
