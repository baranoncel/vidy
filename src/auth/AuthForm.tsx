"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signIn, signUp } from "@/lib/auth-client";
import { Button } from "@/ui/button";
import { Spinner } from "@/ui/feedback";
import { Field, Input } from "@/ui/field";
import { saveBeforeAuthRedirect } from "./before-redirect";
import { safeNext } from "./safe-next";

export type AuthMode = "login" | "register";

interface AuthFormProps {
  mode: AuthMode;
  googleEnabled: boolean;
  /** In the sign-in dialog: called instead of navigating to `next`. */
  onSuccess?: () => void;
  /** In the sign-in dialog: switch forms in place instead of linking to the other page. */
  onSwitchMode?: (mode: AuthMode) => void;
  /** Where Google sends the visitor back to. Defaults to `next`. */
  returnTo?: string;
  /** Headline level: h1 on the auth pages, h2 inside the dialog. */
  headingLevel?: 1 | 2;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}

export function AuthForm({ mode, googleEnabled, onSuccess, onSwitchMode, returnTo, headingLevel = 1 }: AuthFormProps) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isRegister = mode === "register";

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    setError(null);
    if (isRegister && password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setBusy("email");
    const res = isRegister
      ? await signUp.email({ email, password, name: name || email.split("@")[0], callbackURL: next })
      : await signIn.email({ email, password });
    if (res.error) {
      setBusy(null);
      setError(
        res.error.status === 401 || res.error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "That email and password do not match."
          : res.error.code === "USER_ALREADY_EXISTS"
            ? "An account with this email already exists. Sign in instead."
            : res.error.message || "Something went wrong. Try again.",
      );
      return;
    }
    if (onSuccess) {
      setBusy(null);
      onSuccess();
      return;
    }
    router.replace(next);
    router.refresh();
  };

  const google = async () => {
    setBusy("google");
    setError(null);
    // Google is a full redirect: let the page keep its prompt, files and settings first.
    await saveBeforeAuthRedirect();
    const res = await signIn.social({ provider: "google", callbackURL: returnTo ?? next });
    if (res?.error) {
      setBusy(null);
      setError(res.error.message || "Google sign-in is unavailable right now.");
    }
  };

  const Heading = headingLevel === 1 ? "h1" : "h2";
  const otherMode: AuthMode = isRegister ? "login" : "register";
  const otherHref = `${isRegister ? "/login" : "/register"}${next !== "/app" ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="grid gap-7">
      <div className="grid gap-2">
        <Heading className="h2 text-[2rem]">{isRegister ? "Create your account" : "Welcome back"}</Heading>
        <p className="text-ink-3">
          {isRegister ? "Free to start: 500 computational credits once you confirm your email. No card needed." : "Sign in to your projects and computational credits."}
        </p>
      </div>
      {googleEnabled ? (
        <>
          <Button variant="outline" size="lg" onClick={google} disabled={busy !== null} className="w-full">
            {busy === "google" ? <Spinner /> : <GoogleIcon />}
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-ink-3">
            <span className="h-px flex-1 bg-line" />
            or with email
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      ) : null}
      <form onSubmit={onSubmit} className="grid gap-4" noValidate={false}>
        {isRegister ? (
          <Field label="Name" htmlFor="name">
            <Input id="name" name="name" autoComplete="name" maxLength={80} />
          </Field>
        ) : null}
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Password" htmlFor="password" hint={isRegister ? "At least 8 characters." : undefined}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            minLength={isRegister ? 8 : undefined}
            required
          />
        </Field>
        {error ? (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" disabled={busy !== null} className="w-full">
          {busy === "email" ? <Spinner /> : null}
          {isRegister ? "Create account" : "Sign in"}
        </Button>
      </form>
      <p className="text-sm text-ink-3">
        {isRegister ? "Already have an account? " : "New to Vidy? "}
        {onSwitchMode ? (
          <button type="button" onClick={() => onSwitchMode(otherMode)} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            {isRegister ? "Sign in" : "Create an account"}
          </button>
        ) : (
          <Link href={otherHref} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            {isRegister ? "Sign in" : "Create an account"}
          </Link>
        )}
      </p>
      {isRegister ? (
        <p className="text-xs leading-relaxed text-ink-3">
          By creating an account you agree to the <Link href="/terms" className="underline">terms</Link> and{" "}
          <Link href="/privacy" className="underline">privacy policy</Link>.
        </p>
      ) : null}
    </div>
  );
}
