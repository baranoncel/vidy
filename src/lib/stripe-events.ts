import "server-only";
import type Stripe from "stripe";
import { prisma } from "./db";
import { log } from "./logger";
import { COIN_PER_USD } from "./pricing";

/**
 * Stripe webhook handlers. Every handler is idempotent on the event id (the
 * PaymentEvent row), and each grant or claw-back commits in one transaction
 * with its PaymentEvent row, so a retry after a failure never loses or
 * doubles credits.
 */

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Serializes handlers that touch the same Stripe object (a session or a charge) across concurrent deliveries. */
async function lockOn(tx: Tx, key: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`stripe:${key}`}))::text`;
}

/* Checkout ------------------------------------------------------------------- */

const CHECKOUT_KINDS = ["checkout_completed", "checkout_async_succeeded"];

/**
 * checkout.session.completed and checkout.session.async_payment_succeeded.
 * A bundle is granted only once the session is paid: with a delayed method
 * (bank debit, transfer) `completed` arrives unpaid and the money comes with
 * `async_payment_succeeded`. Subscriptions are granted by the invoice instead.
 */
export async function handleCheckoutSession(session: Stripe.Checkout.Session, eventId: string, async: boolean) {
  const userId = session.metadata?.userId;
  const sku = session.metadata?.sku;
  if (!userId || !sku) return;
  const paid = session.payment_status === "paid";
  const bundle = session.mode === "payment" && paid ? await prisma.bundle.findUnique({ where: { sku } }) : null;

  const granted = await prisma.$transaction(async (tx) => {
    await lockOn(tx, session.id);
    if (await tx.paymentEvent.findUnique({ where: { stripeEventId: eventId } })) return 0;
    // Both events of one session can be paid (a retry, or completed then async): grant it once.
    const already = bundle ? await sessionGranted(tx, session.id) : false;
    await tx.paymentEvent.create({
      data: { userId, stripeEventId: eventId, kind: async ? "checkout_async_succeeded" : "checkout_completed", data: session as unknown as object },
    });
    if (!bundle || already) return 0;
    await tx.coinLedger.create({
      data: { userId, delta: bundle.coinAmount, reason: "purchase", stripeEventId: eventId, notes: `Bundle ${bundle.sku}` },
    });
    return bundle.coinAmount;
  });
  if (granted) log.info("coins granted via bundle", { userId, sku, coins: granted });
  else if (session.mode === "payment" && !paid) log.info("checkout not paid yet; waiting for async payment", { userId, sku, status: session.payment_status });
}

async function sessionGranted(tx: Tx, sessionId: string): Promise<boolean> {
  const events = await tx.paymentEvent.findMany({
    where: { kind: { in: CHECKOUT_KINDS }, data: { path: ["id"], equals: sessionId } },
    select: { stripeEventId: true },
  });
  if (!events.length) return false;
  const grants = await tx.coinLedger.count({ where: { reason: "purchase", stripeEventId: { in: events.map((e) => e.stripeEventId) } } });
  return grants > 0;
}

/* Invoices ------------------------------------------------------------------- */

/** Invoices that open a new paid period: the only ones that grant the monthly credits. */
const GRANTING_REASONS = new Set(["subscription_create", "subscription_cycle"]);

export function invoiceGrantsCredits(billingReason: string | null | undefined): boolean {
  return !!billingReason && GRANTING_REASONS.has(billingReason);
}

type InvoiceLine = {
  amount?: number | null;
  proration?: boolean | null;
  price?: { id?: string | null } | null;
  plan?: { id?: string | null } | null;
  pricing?: { price_details?: { price?: string | { id?: string } | null } | null } | null;
  parent?: { subscription_item_details?: { proration?: boolean | null } | null; invoice_item_details?: { proration?: boolean | null } | null } | null;
};

function linePriceId(l: InvoiceLine): string | null {
  const p = l.pricing?.price_details?.price;
  return l.price?.id || (typeof p === "string" ? p : p?.id) || l.plan?.id || null;
}

function lineIsProration(l: InvoiceLine): boolean {
  return !!(l.proration ?? l.parent?.subscription_item_details?.proration ?? l.parent?.invoice_item_details?.proration);
}

/**
 * The price of the plan an invoice is for, read across Stripe API versions
 * (line.price before 2025-03, line.pricing.price_details after). A plan switch
 * puts a negative proration line for the old plan first, so the first line
 * is not the plan: prefer a regular (non-proration) charge, then a positive
 * proration (the new plan's remaining time).
 */
export function subscriptionPriceId(lines: InvoiceLine[]): string | null {
  const positive = lines.filter((l) => (l.amount ?? 0) > 0 && linePriceId(l));
  const regular = positive.find((l) => !lineIsProration(l)) ?? lines.find((l) => !lineIsProration(l) && linePriceId(l));
  const pick = regular ?? positive[0];
  return pick ? linePriceId(pick) : null;
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const i = invoice as unknown as { subscription?: string | { id?: string } | null; parent?: { subscription_details?: { subscription?: string | { id?: string } } } };
  const sub = i.subscription ?? i.parent?.subscription_details?.subscription;
  return typeof sub === "string" ? sub : (sub?.id ?? null);
}

/**
 * invoice.payment_succeeded. A new period (subscription_create or
 * subscription_cycle) sets the plan and grants its monthly credits. A plan
 * switch mid-period (subscription_update, the proration invoice from the
 * portal) only sets the new plan: its credits come with the next cycle.
 * Anything else (manual, threshold) is recorded and changes nothing.
 */
export async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice, eventId: string) {
  const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
  if (!customerId) return;
  const user = await prisma.user.findFirst({ where: { stripeCustomerId: customerId } });
  if (!user) return;
  if (!invoiceSubscriptionId(invoice)) return;
  const reason = invoice.billing_reason ?? null;
  const grant = invoiceGrantsCredits(reason);
  const setsPlan = grant || reason === "subscription_update";

  const lines = ((invoice as unknown as { lines?: { data?: InvoiceLine[] } }).lines?.data ?? []) as InvoiceLine[];
  const priceId = setsPlan ? subscriptionPriceId(lines) : null;
  const bundle = priceId ? await prisma.bundle.findFirst({ where: { stripePriceId: priceId, isSubscription: true, enabled: true } }) : null;
  if (setsPlan && !bundle) log.warn("invoice price did not match any subscription bundle", { userId: user.id, priceId, reason });

  const outcome = await prisma.$transaction(async (tx) => {
    if (await tx.paymentEvent.findUnique({ where: { stripeEventId: eventId } })) return "duplicate";
    await tx.paymentEvent.create({
      data: { userId: user.id, stripeEventId: eventId, kind: "invoice_payment_succeeded", data: invoice as unknown as object },
    });
    if (!bundle) return "recorded";
    await tx.user.update({ where: { id: user.id }, data: { plan: bundle.sku } });
    if (!grant) return "plan";
    await tx.coinLedger.create({
      data: {
        userId: user.id,
        delta: bundle.coinAmount,
        reason: "purchase",
        stripeEventId: eventId,
        notes: `Subscription ${reason === "subscription_create" ? "start" : "cycle"} ${bundle.sku} → ${bundle.coinAmount} coins`,
      },
    });
    return "granted";
  });
  log.info("subscription invoice handled", { userId: user.id, sku: bundle?.sku, reason, outcome });
}

/* Subscription end ----------------------------------------------------------- */

export async function handleSubscriptionCancelled(sub: Stripe.Subscription, eventId: string) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  const user = await prisma.user.findFirst({ where: { stripeCustomerId: customerId } });
  if (!user) return;
  await prisma.$transaction(async (tx) => {
    if (await tx.paymentEvent.findUnique({ where: { stripeEventId: eventId } })) return;
    await tx.paymentEvent.create({
      data: { userId: user.id, stripeEventId: eventId, kind: "subscription_cancelled", data: sub as unknown as object },
    });
    await tx.user.update({ where: { id: user.id }, data: { plan: "free" } });
  });
  log.info("subscription cancelled, plan reset to free", { userId: user.id });
  // Coins already granted in past cycles are kept (user paid for them);
  // just no new monthly grants until they resubscribe.
}

/* Refunds -------------------------------------------------------------------- */

/** Credits per refunded cent: the same rate as COIN_PER_USD. */
const COINS_PER_CENT = COIN_PER_USD / 100;

/**
 * Credits still to claw back for a charge. `amount_refunded` is the charge's
 * running total, so a second partial refund must take only what the earlier
 * ones did not. Events can arrive out of order: never return a negative.
 */
export function clawbackCoins(amountRefundedCents: number, alreadyClawedCoins: number): number {
  const target = Math.max(0, Math.round(amountRefundedCents)) * COINS_PER_CENT;
  return Math.max(0, target - Math.max(0, alreadyClawedCoins));
}

/** charge.refunded: claw back the credits for the newly refunded part of the charge. */
export async function handleChargeRefunded(charge: Stripe.Charge, eventId: string) {
  const customerId = typeof charge.customer === "string" ? charge.customer : charge.customer?.id;
  if (!customerId) return;
  const user = await prisma.user.findFirst({ where: { stripeCustomerId: customerId } });
  if (!user) return;

  const coins = await prisma.$transaction(async (tx) => {
    await lockOn(tx, charge.id);
    if (await tx.paymentEvent.findUnique({ where: { stripeEventId: eventId } })) return 0;
    // Earlier refund events of this charge carry the charge itself as their data.
    const earlier = await tx.paymentEvent.findMany({
      where: { kind: "charge_refunded", data: { path: ["id"], equals: charge.id } },
      select: { stripeEventId: true },
    });
    const taken = earlier.length
      ? await tx.coinLedger.aggregate({ where: { reason: "refund", stripeEventId: { in: earlier.map((e) => e.stripeEventId) } }, _sum: { delta: true } })
      : null;
    const already = -(taken?._sum.delta ?? 0);
    const delta = clawbackCoins(charge.amount_refunded || 0, already);
    await tx.paymentEvent.create({
      data: { userId: user.id, stripeEventId: eventId, kind: "charge_refunded", data: charge as unknown as object },
    });
    if (delta > 0) {
      await tx.coinLedger.create({
        data: {
          userId: user.id,
          delta: -delta,
          reason: "refund",
          stripeEventId: eventId,
          notes: `Charge refund $${((charge.amount_refunded || 0) / 100).toFixed(2)} total, ${delta} coins clawed back now`,
        },
      });
    }
    return delta;
  });
  log.info("charge refund handled", { userId: user.id, chargeId: charge.id, coins });
}
