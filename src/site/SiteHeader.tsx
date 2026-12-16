import Link from "next/link";
import { Logo } from "@/ui/logo";
import { ThemeToggle } from "@/ui/theme";
import { AccountActions } from "./AccountActions";
import { MobileNav } from "./MobileNav";
import { ToolsMenu } from "./ToolsMenu";
import { agentLinks, toolNavGroups, type NavLink } from "./nav";

export function SiteHeader() {
  const groups = toolNavGroups();
  const agents = agentLinks();
  const primary: NavLink[] = [
    ...agents.map((a) => ({ href: a.href, label: a.label })),
    { href: "/tools", label: "All tools" },
    { href: "/templates", label: "Templates" },
    { href: "/pricing", label: "Pricing" },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-md supports-[backdrop-filter]:bg-paper/70">
      <div className="page flex h-16 items-center gap-6">
        <Link href="/" aria-label="Vidy home" className="rounded-control">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {groups.length > 0 ? <ToolsMenu groups={groups} /> : null}
          {agents.map((a) => (
            <Link key={a.href} href={a.href} className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
              {a.label.replace(" agent", "")}
            </Link>
          ))}
          <Link href="/templates" className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
            Templates
          </Link>
          <Link href="/pricing" className="inline-flex h-9 items-center rounded-control px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
            Pricing
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          <AccountActions />
          <MobileNav groups={groups} primary={primary} />
        </div>
      </div>
    </header>
  );
}
