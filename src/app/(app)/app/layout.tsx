import type { Metadata } from "next";
import Link from "next/link";
import { AccountMenu } from "@/app-shell/AccountMenu";
import { AppNav, AppNavRow } from "@/app-shell/AppNav";
import { UpgradeCard } from "@/app-shell/UpgradeCard";
import { CoinBadge } from "@/app-shell/CoinBadge";
import { SignedOutActions } from "@/app-shell/SignedOutActions";
import { AuthGateProvider } from "@/auth/AuthGate";
import { LAUNCH_DISCOUNT_PERCENT, PLANS, formatPrice, planForUser } from "@/lib/plans";
import { PromoBanner } from "@/site/PromoBanner";
import { VerifyEmailBar } from "@/app-shell/VerifyEmailBar";
import { signupBonusPending } from "@/lib/coins";
import { getServerUser } from "@/lib/session";
import { Logo, LogoMark } from "@/ui/logo";
import { ThemeToggle } from "@/ui/theme";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * The app is open to everyone: visitors can look at every tool, model and
 * template. The first action that needs an account opens the sign-in dialog
 * (AuthGate), and every API route checks the session on its own.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerUser();
  const plan = user ? planForUser({ plan: (user as { plan?: string }).plan }) : null;
  const showOffer = !plan || plan.id === "free";
  return (
    <AuthGateProvider signedIn={!!user} googleEnabled={!!process.env.GOOGLE_CLIENT_ID}>
      <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[16.5rem_1fr]">
        <aside className="hidden border-r border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-7 lg:overflow-y-auto lg:p-4">
          <Link href="/" className="flex items-center rounded-control px-2 pt-1" aria-label="Vidy home">
            <Logo />
          </Link>
          <AppNav />
          <div className="mt-auto">
            <UpgradeCard plan={plan ? { id: plan.id, name: plan.name } : null} fromPrice={formatPrice(PLANS.starter.priceUsdCents)} discount={LAUNCH_DISCOUNT_PERCENT} fromRegular={formatPrice(PLANS.starter.regularPriceUsdCents ?? 0)} />
          </div>
        </aside>
        <div className="flex min-w-0 flex-col">
          {showOffer ? <PromoBanner discount={LAUNCH_DISCOUNT_PERCENT} fromPrice={formatPrice(PLANS.starter.priceUsdCents)} fromRegular={formatPrice(PLANS.starter.regularPriceUsdCents ?? 0)} action="paywall" /> : null}
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-paper/80 px-4 backdrop-blur-md lg:px-8">
            <Link href="/" className="lg:hidden" aria-label="Vidy home">
              <LogoMark />
            </Link>
            <div className="ml-auto flex items-center gap-2">
              {user ? (
                <>
                  <CoinBadge />
                  <ThemeToggle />
                  <AccountMenu name={user.name ?? null} email={user.email} image={user.image ?? null} />
                </>
              ) : (
                <>
                  <ThemeToggle />
                  <SignedOutActions />
                </>
              )}
            </div>
          </header>
          <VerifyEmailBar bonusPending={user ? await signupBonusPending(user.id) : true} />
          <div className="border-b border-line px-3 py-2 lg:hidden">
            <AppNavRow />
          </div>
          <main id="main" data-lightbox-group className="min-w-0 flex-1 px-4 py-8 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    </AuthGateProvider>
  );
}
