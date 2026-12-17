"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { authClient, signOut } from "@/lib/auth-client";
import { Button } from "@/ui/button";
import { Field, Input } from "@/ui/field";
import { FormStatus, SectionHeading, SettingsBlock } from "./SettingsDialog";

const CONFIRM_WORD = "DELETE";

export function AccountSection({ email }: { email: string }) {
  const router = useRouter();
  const accounts = useSWR("settings:accounts", async () => (await authClient.listAccounts()).data ?? []);
  const hasPassword = (accounts.data ?? []).some((a) => a.providerId === "credential");
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const ready = typed === CONFIRM_WORD && (!hasPassword || password.length > 0) && !accounts.isLoading;

  const leave = async () => {
    await signOut();
    router.replace("/");
    router.refresh();
  };

  const remove = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setStatus(null);
    const { error } = await authClient.deleteUser(hasPassword ? { password } : {});
    if (error) {
      setBusy(false);
      const stale = /session|fresh|expired/i.test(`${error.code ?? ""} ${error.message ?? ""}`);
      const wrong = /password/i.test(error.message ?? "");
      return setStatus({
        ok: false,
        text: stale
          ? "For your safety, sign out and sign in again, then delete your account right after."
          : wrong
            ? "The password is not right."
            : error.message || "Your account could not be deleted. Try again or contact support.",
      });
    }
    router.replace("/");
    router.refresh();
  };

  return (
    <div className="grid gap-5">
      <SectionHeading title="Account" description={`Signed in as ${email}.`} />
      <SettingsBlock title="Sign out" description="Sign out of Vidy on this device.">
        <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => void leave()}>
          <LogOut aria-hidden="true" /> Sign out
        </Button>
      </SettingsBlock>
      <SettingsBlock
        tone="danger"
        title="Delete account"
        description="Deletes your account, projects, uploads list, chat history and remaining computational credits, and cancels an active subscription. This cannot be undone."
      >
        <form onSubmit={remove} className="grid gap-3">
          <Field label={`Type ${CONFIRM_WORD} to confirm`} htmlFor="delete-confirm">
            <Input id="delete-confirm" autoComplete="off" value={typed} onChange={(e) => (setTyped(e.target.value), setStatus(null))} />
          </Field>
          {hasPassword ? (
            <Field label="Your password" htmlFor="delete-password">
              <Input id="delete-password" type="password" autoComplete="current-password" value={password} onChange={(e) => (setPassword(e.target.value), setStatus(null))} />
            </Field>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="danger" size="sm" disabled={!ready || busy}>
              {busy ? "Deleting..." : "Delete my account"}
            </Button>
            <FormStatus status={status} />
          </div>
        </form>
      </SettingsBlock>
    </div>
  );
}
