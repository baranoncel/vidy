"use client";

import { CreditCard, Laptop, Moon, Palette, ShieldCheck, Sun, TriangleAlert, User, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent } from "@/ui/overlays";
import { AccountSection } from "./AccountSection";
import { AppearanceSection } from "./AppearanceSection";
import { PlanSection } from "./PlanSection";
import { ProfileSection } from "./ProfileSection";
import { SecuritySection } from "./SecuritySection";

export type SettingsTab = "profile" | "security" | "plan" | "appearance" | "account";

const TABS: { id: SettingsTab; label: string; icon: LucideIcon }[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Sign-in and security", icon: ShieldCheck },
  { id: "plan", label: "Plan and computational credits", icon: CreditCard },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "account", label: "Account", icon: TriangleAlert },
];

export interface SettingsUser {
  name: string | null;
  email: string;
  image: string | null;
}

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: SettingsUser;
  initialTab?: SettingsTab;
}

/** Every account setting in one window, opened from the account menu. */
export function SettingsDialog({ open, onOpenChange, user, initialTab = "profile" }: SettingsDialogProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const router = useRouter();
  const close = () => onOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Settings" hideTitle className="max-w-3xl gap-0 overflow-hidden p-0 sm:h-[min(40rem,calc(100dvh-2rem))]">
        <div className="grid h-full min-h-0 sm:grid-cols-[13.5rem_minmax(0,1fr)]">
          <nav aria-label="Settings" className="flex gap-1 overflow-x-auto border-b border-line bg-surface-2/60 p-2 sm:grid sm:content-start sm:border-b-0 sm:border-r sm:p-3">
            <p className="hidden px-2.5 pb-3 pt-1 text-[15px] font-semibold sm:block">Settings</p>
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={tab === t.id ? "page" : undefined}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[13.5px] font-medium transition-colors",
                  tab === t.id ? "bg-surface text-ink shadow-1" : "text-ink-3 hover:bg-surface hover:text-ink",
                  t.id === "account" && tab !== t.id && "sm:mt-4",
                )}
              >
                <t.icon className={cn("size-4", t.id === "account" && "text-danger")} aria-hidden="true" />
                {t.label}
              </button>
            ))}
          </nav>
          <div className="min-h-0 overflow-y-auto p-5 sm:p-7">
            {tab === "profile" ? <ProfileSection user={user} onSaved={() => router.refresh()} /> : null}
            {tab === "security" ? <SecuritySection /> : null}
            {tab === "plan" ? <PlanSection onClose={close} /> : null}
            {tab === "appearance" ? <AppearanceSection /> : null}
            {tab === "account" ? <AccountSection email={user.email} /> : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A titled block inside a section. */
export function SettingsBlock({ title, description, children, tone }: { title: string; description?: string; children?: React.ReactNode; tone?: "danger" }) {
  return (
    <section className={cn("grid gap-4 rounded-panel border p-5", tone === "danger" ? "border-danger/40 bg-danger-soft/20" : "border-line bg-surface-2/40")}>
      <div className="grid gap-1">
        <h3 className="text-[14.5px] font-semibold">{title}</h3>
        {description ? <p className="text-[13px] leading-relaxed text-ink-3">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <header className="grid gap-1 pb-5">
      <h2 className="text-[19px] font-semibold tracking-tight">{title}</h2>
      <p className="text-[13.5px] text-ink-3">{description}</p>
    </header>
  );
}

/** A short result line under a form: saved, or what went wrong. */
export function FormStatus({ status }: { status: { ok: boolean; text: string } | null }) {
  if (!status) return null;
  return (
    <p role={status.ok ? "status" : "alert"} className={cn("text-[13px]", status.ok ? "text-success" : "text-danger")}>
      {status.text}
    </p>
  );
}

export const THEME_OPTIONS = [
  { value: "dark", label: "Dark", icon: Moon },
  { value: "light", label: "Light", icon: Sun },
  { value: "system", label: "Match device", icon: Laptop },
] as const;
