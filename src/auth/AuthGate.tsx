"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogContent } from "@/ui/overlays";
import { LogoMark } from "@/ui/logo";
import { AuthForm, type AuthMode } from "./AuthForm";
import { PaywallDialog } from "./paywall/PaywallDialog";
import type { CreditsNeed, PaywallReason } from "./paywall/useCheckout";

interface AuthGateValue {
  signedIn: boolean;
  /**
   * Resolves true at once for a signed-in visitor. Otherwise opens the sign-in
   * dialog and resolves true after they sign in or sign up, false if they close it.
   * Calls that overlap share the one dialog and all get its answer.
   */
  requireAuth: (reason?: string) => Promise<boolean>;
  /** Opens the dialog without waiting on the result, e.g. from a header button. */
  openAuth: (mode?: AuthMode) => void;
  /**
   * After the server refused an action for lack of computational credits:
   * offers plans or packs in place and resolves true once the balance covers
   * `required` (the caller then retries), false if the dialog is closed.
   */
  requireCredits: (need: CreditsNeed) => Promise<boolean>;
  /**
   * Opens the plans from an upgrade button, a banner or a locked feature. A
   * visitor without an account signs up first; nothing waits on the result.
   */
  openPaywall: (reason?: PaywallReason) => void;
}

const AuthGateContext = createContext<AuthGateValue | null>(null);

interface AuthGateProviderProps {
  signedIn: boolean;
  googleEnabled: boolean;
  children: ReactNode;
}

type Waiters = ((ok: boolean) => void)[];

function settleAll(waiters: { current: Waiters }, ok: boolean) {
  const list = waiters.current;
  waiters.current = [];
  for (const resolve of list) resolve(ok);
}

/**
 * Everything in the app can be looked at without an account. The first action
 * that needs one (an upload, a run) asks for it here, in place, so the visitor
 * keeps the prompt and settings they already filled in. The same goes for
 * running out of computational credits: the top-up happens in a dialog and
 * the action carries on afterwards.
 */
export function AuthGateProvider({ signedIn: initialSignedIn, googleEnabled, children }: AuthGateProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(initialSignedIn);
  // Read by requireAuth, so a call made in the same tick as sign-in (before a re-render) already sees it.
  const signedInNow = useRef(initialSignedIn);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("register");
  const [reason, setReason] = useState<string | null>(null);
  const authWaiters = useRef<Waiters>([]);
  const [creditsNeed, setCreditsNeed] = useState<CreditsNeed | null>(null);
  const creditWaiters = useRef<Waiters>([]);

  const requireAuth = useCallback(
    (why?: string) => {
      if (signedInNow.current) return Promise.resolve(true);
      if (authWaiters.current.length === 0) {
        setReason(why ?? null);
        setMode("register");
        setOpen(true);
      }
      return new Promise<boolean>((resolve) => {
        authWaiters.current.push(resolve);
      });
    },
    [],
  );

  const openAuth = useCallback((m: AuthMode = "register") => {
    settleAll(authWaiters, false);
    setReason(null);
    setMode(m);
    setOpen(true);
  }, []);

  const onSuccess = useCallback(() => {
    signedInNow.current = true;
    setSignedIn(true);
    setOpen(false);
    settleAll(authWaiters, true);
    // Server parts of the page (balance, plan, account menu) pick up the session.
    router.refresh();
  }, [router]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) settleAll(authWaiters, false);
  };

  const requireCredits = useCallback((need: CreditsNeed) => {
    if (creditWaiters.current.length === 0) setCreditsNeed(need);
    return new Promise<boolean>((resolve) => {
      creditWaiters.current.push(resolve);
    });
  }, []);

  const onCreditsSettle = useCallback(
    (ok: boolean) => {
      setCreditsNeed(null);
      settleAll(creditWaiters, ok);
      // A new plan changes what the page may do (export size, watermark, banners): reload its server parts.
      if (ok) router.refresh();
    },
    [router],
  );

  const openPaywall = useCallback(
    (why: PaywallReason = "upgrade") => {
      void requireAuth("Create a free account to pick a plan.").then((ok) => {
        if (ok) void requireCredits({ required: 0, reason: why });
      });
    },
    [requireAuth, requireCredits],
  );

  const value = useMemo(() => ({ signedIn, requireAuth, openAuth, requireCredits, openPaywall }), [signedIn, requireAuth, openAuth, requireCredits, openPaywall]);
  const returnTo = typeof window === "undefined" ? pathname : window.location.pathname + window.location.search;

  return (
    <AuthGateContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent title={mode === "register" ? "Create your account" : "Sign in"} hideTitle className="max-w-md p-7 sm:p-8">
          <div className="grid gap-6">
            <div className="flex items-center gap-3">
              <LogoMark className="size-9" />
              {reason ? <p className="text-sm text-ink-2">{reason}</p> : null}
            </div>
            <AuthForm mode={mode} googleEnabled={googleEnabled} onSuccess={onSuccess} onSwitchMode={setMode} returnTo={returnTo} headingLevel={2} />
          </div>
        </DialogContent>
      </Dialog>
      <PaywallDialog need={creditsNeed} onSettle={onCreditsSettle} />
    </AuthGateContext.Provider>
  );
}

/** Outside the provider (public pages) every action is treated as signed in; the API still checks. */
export function useAuthGate(): AuthGateValue {
  const ctx = useContext(AuthGateContext);
  if (ctx) return ctx;
  return {
    signedIn: true,
    requireAuth: () => Promise.resolve(true),
    openAuth: () => undefined,
    requireCredits: () => {
      window.location.assign("/app/billing");
      return Promise.resolve(false);
    },
    openPaywall: () => window.location.assign("/pricing#plans"),
  };
}
