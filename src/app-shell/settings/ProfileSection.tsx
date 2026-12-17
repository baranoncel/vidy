"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/ui/button";
import { Field, Input } from "@/ui/field";
import { FormStatus, SectionHeading, SettingsBlock, type SettingsUser } from "./SettingsDialog";

const MAX_NAME = 80;

export function ProfileSection({ user, onSaved }: { user: SettingsUser; onSaved: () => void }) {
  const [name, setName] = useState(user.name ?? "");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const trimmed = name.trim();
  const changed = trimmed !== (user.name ?? "").trim();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed || !changed) return;
    setSaving(true);
    setStatus(null);
    const { error } = await authClient.updateUser({ name: trimmed.slice(0, MAX_NAME) });
    setSaving(false);
    if (error) return setStatus({ ok: false, text: error.message || "Your name could not be saved. Try again." });
    setStatus({ ok: true, text: "Saved." });
    onSaved();
  };

  const initial = (trimmed || user.email).slice(0, 1).toUpperCase();
  return (
    <div className="grid gap-5">
      <SectionHeading title="Profile" description="How you appear in Vidy." />
      <div className="flex items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-3 text-xl font-semibold text-ink-2 ring-1 ring-line">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatar host varies by provider
            <img src={user.image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            initial
          )}
        </span>
        <div className="grid min-w-0">
          <p className="truncate text-[15px] font-semibold">{trimmed || "No name yet"}</p>
          <p className="truncate text-[13px] text-ink-3">{user.email}</p>
        </div>
      </div>
      <SettingsBlock title="Your name">
        <form onSubmit={save} className="grid gap-3">
          <Field label="Name" htmlFor="settings-name">
            <Input id="settings-name" value={name} maxLength={MAX_NAME} autoComplete="name" onChange={(e) => (setName(e.target.value), setStatus(null))} />
          </Field>
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={!trimmed || !changed || saving}>
              {saving ? "Saving..." : "Save name"}
            </Button>
            <FormStatus status={status} />
          </div>
        </form>
      </SettingsBlock>
      <SettingsBlock title="Email" description="The address you sign in with. To use a different one, create a new account with it.">
        <p className="rounded-control border border-line bg-surface px-3 py-2.5 text-[14px] text-ink-2">{user.email}</p>
      </SettingsBlock>
    </div>
  );
}
