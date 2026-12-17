"use client";

import { Blocks, BrainCircuit, Clapperboard, CreditCard, Film, Grid3x3, Image as ImageIcon, LayoutTemplate, Library, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const CREATE: NavItem[] = [
  { href: "/app/editor", label: "AI video editor", icon: Clapperboard },
  { href: "/app/video", label: "AI video generator", icon: Film },
  { href: "/app/image", label: "AI image generator", icon: ImageIcon },
  { href: "/app/creative", label: "Creative agent", icon: BrainCircuit },
  { href: "/app/storyboard", label: "Storyboard 3x3", icon: Grid3x3 },
  { href: "/app/tools", label: "AI tools", icon: Blocks },
];
const YOURS: NavItem[] = [
  { href: "/app/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/app/library", label: "Library", icon: Library },
  { href: "/app/billing", label: "Plan and billing", icon: CreditCard },
];

export const APP_NAV = [...CREATE, ...YOURS] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-[12px] py-1.5 pl-1.5 pr-3 text-[14px] transition-colors",
        active ? "bg-surface font-semibold text-ink shadow-1" : "font-medium text-ink-2 hover:bg-surface-2 hover:text-ink",
      )}
    >
      {active ? <span aria-hidden="true" className="absolute -left-4 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-signal" /> : null}
      <span
        aria-hidden="true"
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-[10px] transition-colors",
          active ? "bg-signal text-signal-ink" : "bg-surface-2 text-ink-3 group-hover:text-ink",
        )}
      >
        <item.icon className="size-[17px]" />
      </span>
      {item.label}
    </Link>
  );
}

/** The app's side menu: what you make, then what you keep. */
export function AppNav() {
  const active = useActive();
  return (
    <nav aria-label="App" className="grid gap-6">
      <div className="grid gap-1">
        <p className="px-2 pb-1 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-3">Create</p>
        {CREATE.map((item) => (
          <NavLink key={item.href} item={item} active={active(item.href)} />
        ))}
      </div>
      <div className="grid gap-1">
        <p className="px-2 pb-1 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-3">Yours</p>
        {YOURS.map((item) => (
          <NavLink key={item.href} item={item} active={active(item.href)} />
        ))}
      </div>
    </nav>
  );
}

/** The same links in one scrolling row, under the header on small screens. */
export function AppNavRow() {
  const active = useActive();
  return (
    <nav aria-label="App" className="hide-scrollbar flex gap-1.5 overflow-x-auto">
      {APP_NAV.map((item) => {
        const on = active(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors",
              on ? "bg-signal text-signal-ink" : "bg-surface-2 text-ink-2 hover:text-ink",
            )}
          >
            <item.icon className="size-4" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
