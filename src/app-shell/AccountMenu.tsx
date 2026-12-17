"use client";

import { CreditCard, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/lib/auth-client";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/ui/overlays";
import { SettingsDialog, type SettingsTab } from "./settings/SettingsDialog";

export function AccountMenu({ name, email, image }: { name: string | null; email: string; image: string | null }) {
  const router = useRouter();
  const [settings, setSettings] = useState<SettingsTab | null>(null);
  const initials = (name || email).trim().slice(0, 1).toUpperCase();
  return (
    <>
    <Menu>
      <MenuTrigger className="grid size-9 place-items-center overflow-hidden rounded-full bg-surface-3 text-sm font-semibold text-ink-2 ring-offset-2 transition-shadow hover:ring-2 hover:ring-line-strong" aria-label="Account menu">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatar host varies by provider
          <img src={image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          initials
        )}
      </MenuTrigger>
      <MenuContent align="end">
        <MenuLabel>
          <span className="block truncate normal-case tracking-normal text-ink">{name || "Your account"}</span>
          <span className="block truncate normal-case tracking-normal">{email}</span>
        </MenuLabel>
        <MenuSeparator />
        <MenuItem onSelect={() => setSettings("profile")}>
          <Settings /> Settings
        </MenuItem>
        <MenuItem onSelect={() => setSettings("plan")}>
          <CreditCard /> Plan and computational credits
        </MenuItem>
        <MenuItem asChild>
          <Link href="/app/billing">
            <CreditCard /> Billing
          </Link>
        </MenuItem>
        <MenuItem
          onSelect={async () => {
            await signOut();
            router.replace("/");
            router.refresh();
          }}
        >
          <LogOut /> Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
    {settings ? <SettingsDialog key={settings} open onOpenChange={(o) => !o && setSettings(null)} user={{ name, email, image }} initialTab={settings} /> : null}
    </>
  );
}
