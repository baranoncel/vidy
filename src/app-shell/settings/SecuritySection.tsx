"use client";

import { Check, Laptop, Smartphone } from "lucide-react";
import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { authClient, useSession } from "@/lib/auth-client";
import { Button } from "@/ui/button";
import { Spinner } from "@/ui/feedback";
import { Field, Input } from "@/ui/field";
import { FormStatus, SectionHeading, SettingsBlock } from "./SettingsDialog";

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;

interface SessionRow {
  id: string;
  createdAt: Date | string;
  userAgent?: string | null;
}

/** A readable device name from a user agent, without a parser dependency. */
export function deviceName(ua: string | null | undefined): { label: string; mobile: boolean } {
  const s = ua ?? "";
  const browser = /Edg\//.test(s) ? "Edge" : /OPR\//.test(s) ? "Opera" : /Chrome\//.test(s) ? "Chrome" : /Firefox\//.test(s) ? "Firefox" : /Safari\//.test(s) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(s) ? "iOS" : /Android/.test(s) ? "Android" : /Mac OS X/.test(s) ? "macOS" : /Windows/.test(s) ? "Windows" : /Linux/.test(s) ? "Linux" : "";
  return { label: os ? `${browser} on ${os}` : browser, mobile: /Mobile|iPhone|Android/.test(s) };
}

export function SecuritySection() {
  const { data: session } = useSession();
  const accounts = useSWR("settings:accounts", async () => (await authClient.listAccounts()).data ?? []);
  const sessions = useSWR("settings:sessions", async () => ((await authClient.listSessions()).data ?? []) as SessionRow[]);
  const providers = new Set((accounts.data ?? []).map((a) => a.providerId));
  const hasPassword = providers.has("credential");
  const currentId = session?.session.id;
  const others = (sessions.data ?? []).filter((s) => s.id !== currentId);
  const [revoking, setRevoking] = useState(false);
  const [revokeStatus, setRevokeStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const revokeOthers = async () => {
    setRevoking(true);
    const { error } = await authClient.revokeOtherSessions();
    setRevoking(false);
    setRevokeStatus(error ? { ok: false, text: error.message || "Could not sign out the other devices." } : { ok: true, text: "Signed out of every other device." });
    void sessions.mutate();
  };

  return (
    <div className="grid gap-5">
      <SectionHeading title="Sign-in and security" description="How you sign in, your password and the devices signed in to your account." />
      <SettingsBlock title="Sign-in methods">
        {accounts.isLoading ? (
          <Spinner />
        ) : (
          <ul className="grid gap-2">
            {[
              { id: "google", label: "Google" },
              { id: "credential", label: "Email and password" },
            ].map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-control border border-line bg-surface px-3 py-2.5 text-[14px]">
                {m.label}
                {providers.has(m.id) ? (
                  <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-success">
                    <Check className="size-3.5" aria-hidden="true" /> Connected
                  </span>
                ) : (
                  <span className="text-[12.5px] text-ink-3">Not used</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </SettingsBlock>

      {accounts.isLoading ? null : hasPassword ? (
        <PasswordForm />
      ) : (
        <SettingsBlock title="Password" description="You sign in with Google, so there is no Vidy password to change. Your Google account's security settings apply." />
      )}

      <SettingsBlock title="Devices" description="Where your account is signed in now.">
        {sessions.isLoading ? (
          <Spinner />
        ) : (
          <ul className="grid gap-2">
            {(sessions.data ?? []).map((s) => {
              const device = deviceName(s.userAgent);
              const Icon = device.mobile ? Smartphone : Laptop;
              return (
                <li key={s.id} className="flex items-center gap-3 rounded-control border border-line bg-surface px-3 py-2.5">
                  <Icon className="size-4 text-ink-3" aria-hidden="true" />
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate text-[14px]">{device.label}</span>
                    <span className="text-[12px] text-ink-3">Signed in {new Date(s.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                  </span>
                  {s.id === currentId ? <span className="rounded-full bg-signal/15 px-2 py-0.5 text-[11.5px] font-medium text-signal-text">This device</span> : null}
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" size="sm" disabled={!others.length || revoking} onClick={() => void revokeOthers()}>
            {revoking ? "Signing out..." : others.length ? `Sign out of ${others.length} other ${others.length === 1 ? "device" : "devices"}` : "No other devices"}
          </Button>
          <FormStatus status={revokeStatus} />
        </div>
      </SettingsBlock>
    </div>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const tooShort = next.length > 0 && next.length < MIN_PASSWORD;
  const mismatch = confirm.length > 0 && confirm !== next;
  const ready = current.length > 0 && next.length >= MIN_PASSWORD && next === confirm && next !== current;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setSaving(true);
    setStatus(null);
    const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: signOutOthers });
    setSaving(false);
    if (error) {
      const wrong = /invalid|incorrect/i.test(error.message ?? "");
      return setStatus({ ok: false, text: wrong ? "The current password is not right." : error.message || "The password could not be changed. Try again." });
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    setStatus({ ok: true, text: signOutOthers ? "Password changed. Other devices were signed out." : "Password changed." });
  };

  return (
    <SettingsBlock title="Password" description={`At least ${MIN_PASSWORD} characters.`}>
      <form onSubmit={submit} className="grid gap-3">
        <Field label="Current password" htmlFor="pw-current">
          <Input id="pw-current" type="password" autoComplete="current-password" maxLength={MAX_PASSWORD} value={current} onChange={(e) => (setCurrent(e.target.value), setStatus(null))} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="New password" htmlFor="pw-new" error={tooShort ? `Use at least ${MIN_PASSWORD} characters.` : null}>
            <Input id="pw-new" type="password" autoComplete="new-password" maxLength={MAX_PASSWORD} value={next} onChange={(e) => (setNext(e.target.value), setStatus(null))} />
          </Field>
          <Field label="Repeat new password" htmlFor="pw-confirm" error={mismatch ? "The passwords do not match." : null}>
            <Input id="pw-confirm" type="password" autoComplete="new-password" maxLength={MAX_PASSWORD} value={confirm} onChange={(e) => (setConfirm(e.target.value), setStatus(null))} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-[13.5px] text-ink-2">
          <input type="checkbox" checked={signOutOthers} onChange={(e) => setSignOutOthers(e.target.checked)} className="size-4 accent-[var(--signal)]" />
          Sign out of other devices
        </label>
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={!ready || saving}>
            {saving ? "Changing..." : "Change password"}
          </Button>
          <FormStatus status={status} />
        </div>
      </form>
    </SettingsBlock>
  );
}
