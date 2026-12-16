"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogContent } from "@/ui/overlays";
import { LogoMark } from "@/ui/logo";
import { AuthForm, type AuthMode } from "./AuthForm";

interface AuthGateValue {
  signedIn: boolean;
  /**
   * Resolves true at once for a signed-in visitor. Otherwise opens the sign-in
   * dialog and resolves true after they sign in or sign up, false if they close it.
   */
  requireAuth: (reason?: string) => Promise<boolean>;
  /** Opens the dialog without waiting on the result, e.g. from a header button. */
  openAuth: (mode?: AuthMode) => void;
}

const AuthGateContext = createContext<AuthGateValue | null>(null);

interface AuthGateProviderProps {
  signedIn: boolean;
  googleEnabled: boolean;
  children: ReactNode;
}

/**
 * Everything in the app can be looked at without an account. The first action
 * that needs one (an upload, a run) asks for it here, in place, so the visitor
 * keeps the prompt and settings they already filled in.
 */
export function AuthGateProvider({ signedIn: initialSignedIn, googleEnabled, children }: AuthGateProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(initialSignedIn);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("register");
  const [reason, setReason] = useState<string | null>(null);
  const pending = useRef<((ok: boolean) => void) | null>(null);

  const settle = useCallback((ok: boolean) => {
    pending.current?.(ok);
    pending.current = null;
  }, []);

  const requireAuth = useCallback(
    (why?: string) => {
      if (signedIn) return Promise.resolve(true);
      settle(false);
      setReason(why ?? null);
      setMode("register");
      setOpen(true);
      return new Promise<boolean>((resolve) => {
        pending.current = resolve;
      });
    },
    [signedIn, settle],
  );

  const openAuth = useCallback(
    (m: AuthMode = "register") => {
      settle(false);
      setReason(null);
      setMode(m);
      setOpen(true);
    },
    [settle],
  );

  const onSuccess = useCallback(() => {
    setSignedIn(true);
    setOpen(false);
    settle(true);
    // Server parts of the page (balance, plan, account menu) pick up the session.
    router.refresh();
  }, [router, settle]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) settle(false);
  };

  const value = useMemo(() => ({ signedIn, requireAuth, openAuth }), [signedIn, requireAuth, openAuth]);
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
    </AuthGateContext.Provider>
  );
}

/** Outside the provider (public pages) every action is treated as signed in; the API still checks. */
export function useAuthGate(): AuthGateValue {
  const ctx = useContext(AuthGateContext);
  if (ctx) return ctx;
  return { signedIn: true, requireAuth: () => Promise.resolve(true), openAuth: () => undefined };
}
