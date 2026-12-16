import type { Metadata } from "next";
import { getCoinBalance } from "@/lib/coins";
import { topUpBundles } from "@/lib/coin-examples";
import { prisma } from "@/lib/db";
import { PLAN_ORDER, PLANS, formatPrice, planForUser } from "@/lib/plans";
import { SignInPanel } from "@/app-shell/SignInPanel";
import { getServerUser } from "@/lib/session";
import { ManageSubscription } from "@/app-shell/ManageSubscription";
import { CheckoutButton } from "@/site/pricing/CheckoutButton";
import { Notice } from "@/ui/feedback";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plan and computational credits", robots: { index: false, follow: false } };

const REASONS: Record<string, string> = {
  signup: "Welcome computational credits",
  purchase: "Purchase",
  spend: "AI run",
  refund: "Refund",
  reconcile: "Price adjustment",
  bonus: "Bonus",
  adjust: "Adjustment",
  expire: "Expired",
};

const HISTORY_ROWS = 30;
const coins = (n: number) => n.toLocaleString("en-US");
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

type Search = { searchParams: Promise<{ checkout?: string }> };

export default async function BillingPage({ searchParams }: Search) {
  const user = await getServerUser();
  if (!user) {
    return (
      <div className="grid gap-8">
        <h1 className="h2">Plan and computational credits</h1>
        <SignInPanel title="Your plan and balance" text="Create a free account to get 500 computational credits, see your balance and choose a plan." />
      </div>
    );
  }
  const [{ checkout }, account, balance, history, topUps] = await Promise.all([
    searchParams,
    prisma.user.findUnique({ where: { id: user.id }, select: { plan: true, stripeCustomerId: true } }),
    getCoinBalance(user.id),
    prisma.coinLedger.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: HISTORY_ROWS }),
    topUpBundles(),
  ]);
  const plan = planForUser({ plan: account?.plan });
  const paid = plan.id !== "free";
  const upgrades = PLAN_ORDER.filter((id) => PLANS[id].stripeSku && PLANS[id].priceUsdCents > plan.priceUsdCents);

  return (
    <div className="grid max-w-5xl gap-10">
      <header className="grid gap-1.5">
        <h1 className="h2">Plan and computational credits</h1>
        <p className="text-ink-2">1 computational credit is $0.001. Every AI run shows its price before it starts, and failed runs are refunded.</p>
      </header>

      {checkout === "success" ? (
        <Notice tone="success" title="Payment received">
          Your computational credits are added as soon as Stripe confirms the payment, usually within a minute.
        </Notice>
      ) : null}

      <section aria-label="Balance and plan" className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-1 rounded-feature border border-line bg-surface p-6 shadow-1">
          <span className="text-sm text-ink-3">Computational credit balance</span>
          <span className="tabular text-5xl font-semibold tracking-[-0.04em]">{coins(balance)}</span>
          <span className="text-sm text-ink-3">About ${(balance / 1000).toFixed(2)} of AI runs</span>
        </div>
        <div className="grid content-start gap-3 rounded-feature border border-line bg-surface p-6 shadow-1">
          <span className="text-sm text-ink-3">Plan</span>
          <span className="text-2xl font-semibold">
            {plan.name}
            {paid ? <span className="ml-2 text-base font-normal text-ink-3">{formatPrice(plan.priceUsdCents)} a month</span> : null}
          </span>
          <p className="text-sm leading-relaxed text-ink-2">{plan.summary}</p>
          {account?.stripeCustomerId ? <ManageSubscription /> : null}
        </div>
      </section>

      {upgrades.length ? (
        <section aria-labelledby="upgrade-heading" className="grid gap-4">
          <h2 id="upgrade-heading" className="h3">
            {paid ? "Change plan" : "Get a plan"}
          </h2>
          <ul className="grid gap-3 md:grid-cols-3">
            {upgrades.map((id) => {
              const p = PLANS[id];
              return (
                <li key={id} className="grid content-start gap-3 rounded-panel border border-line bg-surface p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{p.name}</span>
                    <span className="tabular text-sm text-ink-2">{formatPrice(p.priceUsdCents)} / month</span>
                  </div>
                  <span className="tabular text-sm text-ink-3">{coins(p.monthlyCoins)} computational credits a month</span>
                  {paid ? (
                    <p className="text-[13px] text-ink-3">Switch plans from Manage subscription so you are not billed twice.</p>
                  ) : (
                    <CheckoutButton sku={p.stripeSku!} label={`Choose ${p.name}`} variant={id === "creator" ? "signal" : "outline"} />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {paid && topUps.length ? (
        <section aria-labelledby="topup-heading" className="grid gap-4">
          <h2 id="topup-heading" className="h3">
            Top up computational credits
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {topUps.map((t) => (
              <li key={t.sku} className="grid gap-3 rounded-panel border border-line bg-surface p-5">
                <span className="tabular text-lg font-semibold">{coins(t.coinAmount)} computational credits</span>
                <CheckoutButton sku={t.sku} label={`Buy for ${formatPrice(t.priceUsdCents)}`} variant="outline" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="history-heading" className="grid gap-4">
        <h2 id="history-heading" className="h3">
          Computational credit history
        </h2>
        {history.length ? (
          <div className="overflow-x-auto rounded-panel border border-line bg-surface">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-ink-3">
                  <th scope="col" className="p-3 font-medium">Date</th>
                  <th scope="col" className="p-3 font-medium">What</th>
                  <th scope="col" className="p-3 text-right font-medium">Computational credits</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id} className="border-b border-line last:border-0">
                    <td className="tabular whitespace-nowrap p-3 text-ink-3">{date.format(row.createdAt)}</td>
                    <td className="p-3">{REASONS[row.reason] ?? row.reason}</td>
                    <td className={`tabular p-3 text-right font-medium ${row.delta > 0 ? "text-success" : ""}`}>
                      {row.delta > 0 ? "+" : ""}
                      {coins(row.delta)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-ink-3">No computational credit activity yet.</p>
        )}
      </section>
    </div>
  );
}
