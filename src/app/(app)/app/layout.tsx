import type { Metadata } from "next";
import Link from "next/link";
import { AccountMenu } from "@/app-shell/AccountMenu";
import { AppNav } from "@/app-shell/AppNav";
import { CoinBadge } from "@/app-shell/CoinBadge";
import { planForUser } from "@/lib/plans";
import { requireServerUser } from "@/lib/session";
import { Badge } from "@/ui/badge";
import { LogoMark } from "@/ui/logo";
import { ThemeToggle } from "@/ui/theme";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireServerUser("/app");
  const plan = planForUser({ plan: (user as { plan?: string }).plan });
  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden border-r border-line bg-surface-2/60 lg:flex lg:flex-col lg:gap-6 lg:p-4">
        <Link href="/app" className="flex items-center gap-2 rounded-control px-2 py-1" aria-label="Projects">
          <LogoMark />
          <span className="text-[17px] font-semibold tracking-[-0.03em]">vidy</span>
        </Link>
        <AppNav />
        <div className="mt-auto grid gap-2 rounded-panel border border-line bg-surface p-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-medium">{plan.name} plan</span>
            {plan.id === "free" ? <Badge tone="outline">720p</Badge> : null}
          </div>
          {plan.id === "free" ? (
            <Link href="/pricing" className="text-ink-3 underline decoration-line-strong underline-offset-4 hover:text-ink">
              Upgrade for 1080p and monthly coins
            </Link>
          ) : null}
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-paper/85 px-4 backdrop-blur-md lg:px-8">
          <Link href="/app" className="lg:hidden" aria-label="Projects">
            <LogoMark />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <CoinBadge />
            <ThemeToggle />
            <AccountMenu name={user.name ?? null} email={user.email} image={user.image ?? null} />
          </div>
        </header>
        <div className="border-b border-line px-3 py-2 lg:hidden">
          <AppNav orientation="horizontal" />
        </div>
        <main id="main" className="min-w-0 flex-1 px-4 py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
