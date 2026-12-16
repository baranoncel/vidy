"use client";

import { CreditCard, FolderOpen, Library, Sparkles, Wand2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export const APP_NAV = [
  { href: "/app", label: "Projects", icon: FolderOpen, exact: true },
  { href: "/app/create", label: "Generate video", icon: Sparkles },
  { href: "/app/tools", label: "AI tools", icon: Wand2 },
  { href: "/app/library", label: "Library", icon: Library },
  { href: "/app/billing", label: "Plan and coins", icon: CreditCard },
] as const;

export function AppNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="App" className={cn(orientation === "vertical" ? "grid gap-0.5" : "flex gap-1 overflow-x-auto hide-scrollbar")}>
      {APP_NAV.map((item) => {
        const isActive = active(item.href, "exact" in item ? item.exact : false);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-control px-3 py-2 text-sm font-medium transition-colors",
              isActive ? "bg-surface text-ink shadow-1" : "text-ink-3 hover:bg-surface-2 hover:text-ink",
            )}
          >
            <item.icon className={cn("size-4", isActive ? "text-ink" : "text-ink-3")} aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

