import { NextResponse, type NextRequest } from "next/server";
import { requireUser, withErrors } from "@/lib/api";
import { topUpBundles } from "@/lib/coin-examples";
import { getCoinBalance } from "@/lib/coins";
import { prisma } from "@/lib/db";
import { planOffers, type PlanOffer } from "@/lib/plan-offers";
import { PLAN_ORDER, planForUser } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface BillingOffers {
  balance: number;
  plan: { id: string; name: string };
  /** Paid plans above the current one; empty for subscribers, who switch from the billing page. */
  plans: PlanOffer[];
  /** One-off packs, offered to subscribers only (the checkout route enforces the same rule). */
  topUps: { sku: string; coinAmount: number; priceUsdCents: number }[];
}

/** What the "not enough computational credits" dialog can offer this user, without leaving the page. */
export const GET = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  const [account, balance, packs, offers] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { plan: true } }),
    getCoinBalance(user.id),
    topUpBundles(),
    planOffers(),
  ]);
  const plan = planForUser({ plan: account?.plan });
  const subscriber = plan.id !== "free";
  const body: BillingOffers = {
    balance,
    plan: { id: plan.id, name: plan.name },
    plans: subscriber ? [] : offers.filter((o) => o.sku && PLAN_ORDER.indexOf(o.id) > PLAN_ORDER.indexOf(plan.id)),
    topUps: subscriber ? packs : [],
  };
  return NextResponse.json(body);
});
