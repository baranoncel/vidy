import { NextResponse, type NextRequest } from "next/server";
import { requireUser, withErrors } from "@/lib/api";
import { topUpBundles } from "@/lib/coin-examples";
import { getCoinBalance } from "@/lib/coins";
import { prisma } from "@/lib/db";
import { PLAN_ORDER, PLANS, planForUser } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface BillingOffers {
  balance: number;
  plan: { id: string; name: string };
  /** Plans above the current one; empty for subscribers, who switch from the billing page. */
  plans: { sku: string; name: string; priceUsdCents: number; monthlyCoins: number; summary: string }[];
  /** One-off packs, offered to subscribers only (the checkout route enforces the same rule). */
  topUps: { sku: string; coinAmount: number; priceUsdCents: number }[];
}

/** What the "not enough computational credits" dialog can offer this user, without leaving the page. */
export const GET = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  const [account, balance, packs] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { plan: true } }),
    getCoinBalance(user.id),
    topUpBundles(),
  ]);
  const plan = planForUser({ plan: account?.plan });
  const subscriber = plan.id !== "free";
  const body: BillingOffers = {
    balance,
    plan: { id: plan.id, name: plan.name },
    plans: subscriber
      ? []
      : PLAN_ORDER.filter((id) => PLANS[id].stripeSku).map((id) => {
          const p = PLANS[id];
          return { sku: p.stripeSku!, name: p.name, priceUsdCents: p.priceUsdCents, monthlyCoins: p.monthlyCoins, summary: p.summary };
        }),
    topUps: subscriber ? packs : [],
  };
  return NextResponse.json(body);
});
