import { beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";

vi.mock("server-only", () => ({}));
vi.mock("./logger", () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

/* A small in-memory stand-in for the Prisma calls the handlers make. */
type Event = { userId: string; stripeEventId: string; kind: string; data: { id?: string } };
type Ledger = { userId: string; delta: number; reason: string; stripeEventId?: string; notes?: string };
const db = {
  events: [] as Event[],
  ledger: [] as Ledger[],
  users: [{ id: "u1", stripeCustomerId: "cus_1", plan: "free" }],
  bundles: [
    { sku: "coins_5k", coinAmount: 5000, stripePriceId: "price_topup", isSubscription: false, enabled: true },
    { sku: "sub_starter", coinAmount: 10_000, stripePriceId: "price_starter", isSubscription: true, enabled: true },
    { sku: "sub_creator", coinAmount: 35_000, stripePriceId: "price_creator", isSubscription: true, enabled: true },
  ],
};
const matchesEvent = (e: Event, where: { kind?: string | { in: string[] }; data?: { path: string[]; equals: string } }) =>
  (!where.kind || (typeof where.kind === "string" ? e.kind === where.kind : where.kind.in.includes(e.kind))) && (!where.data || e.data.id === where.data.equals);
const matchesLedger = (l: Ledger, where: { reason?: string; stripeEventId?: { in: string[] } }) =>
  (!where.reason || l.reason === where.reason) && (!where.stripeEventId || (!!l.stripeEventId && where.stripeEventId.in.includes(l.stripeEventId)));
const prisma = {
  $queryRaw: vi.fn(async () => []),
  $transaction: async <T,>(fn: (tx: unknown) => Promise<T>) => fn(prisma),
  bundle: {
    findUnique: async ({ where }: { where: { sku: string } }) => db.bundles.find((b) => b.sku === where.sku) ?? null,
    findFirst: async ({ where }: { where: { stripePriceId: string } }) => db.bundles.find((b) => b.stripePriceId === where.stripePriceId && b.isSubscription) ?? null,
  },
  user: {
    findFirst: async ({ where }: { where: { stripeCustomerId: string } }) => db.users.find((u) => u.stripeCustomerId === where.stripeCustomerId) ?? null,
    update: async ({ where, data }: { where: { id: string }; data: { plan: string } }) => Object.assign(db.users.find((u) => u.id === where.id)!, data),
  },
  paymentEvent: {
    findUnique: async ({ where }: { where: { stripeEventId: string } }) => db.events.find((e) => e.stripeEventId === where.stripeEventId) ?? null,
    findMany: async ({ where }: { where: Parameters<typeof matchesEvent>[1] }) => db.events.filter((e) => matchesEvent(e, where)),
    create: async ({ data }: { data: Event }) => {
      if (db.events.some((e) => e.stripeEventId === data.stripeEventId)) throw new Error("unique violation");
      db.events.push(JSON.parse(JSON.stringify(data)));
    },
  },
  coinLedger: {
    create: async ({ data }: { data: Ledger }) => void db.ledger.push(data),
    count: async ({ where }: { where: Parameters<typeof matchesLedger>[1] }) => db.ledger.filter((l) => matchesLedger(l, where)).length,
    aggregate: async ({ where }: { where: Parameters<typeof matchesLedger>[1] }) => ({ _sum: { delta: db.ledger.filter((l) => matchesLedger(l, where)).reduce((n, l) => n + l.delta, 0) } }),
  },
};
vi.mock("./db", () => ({ prisma }));

const { clawbackCoins, handleChargeRefunded, handleCheckoutSession, handleInvoicePaymentSucceeded, invoiceGrantsCredits, subscriptionPriceId } = await import("./stripe-events");

const balance = () => db.ledger.reduce((n, l) => n + l.delta, 0);

beforeEach(() => {
  db.events = [];
  db.ledger = [];
  db.users[0].plan = "free";
});

describe("charge.refunded claws back only the newly refunded part (M4)", () => {
  const charge = (amountRefunded: number) => ({ id: "ch_1", customer: "cus_1", amount: 900, amount_refunded: amountRefunded }) as unknown as Stripe.Charge;

  it("two partial refunds claw back each part once, not the first part twice", async () => {
    await handleChargeRefunded(charge(300), "evt_r1");
    await handleChargeRefunded(charge(500), "evt_r2");
    expect(db.ledger.map((l) => l.delta)).toEqual([-3000, -2000]);
    expect(balance()).toBe(-5000);
  });

  it("is idempotent on the event id", async () => {
    await handleChargeRefunded(charge(300), "evt_r1");
    await handleChargeRefunded(charge(300), "evt_r1");
    expect(balance()).toBe(-3000);
  });

  it("takes nothing more when an older event arrives after a newer one", async () => {
    await handleChargeRefunded(charge(500), "evt_r2");
    await handleChargeRefunded(charge(300), "evt_r1");
    expect(balance()).toBe(-5000);
    expect(db.events).toHaveLength(2);
  });

  it("keeps refunds of different charges apart", async () => {
    await handleChargeRefunded(charge(300), "evt_r1");
    await handleChargeRefunded({ ...charge(300), id: "ch_2" } as Stripe.Charge, "evt_r3");
    expect(balance()).toBe(-6000);
  });

  it("clawbackCoins: cents to credits at 10 a cent, minus what was taken, never negative", () => {
    expect(clawbackCoins(500, 3000)).toBe(2000);
    expect(clawbackCoins(300, 5000)).toBe(0);
    expect(clawbackCoins(900, 0)).toBe(9000);
  });
});

describe("subscription invoices (M5)", () => {
  const invoice = (billing_reason: string, lines: object[], id = "in_1") =>
    ({ id, customer: "cus_1", subscription: "sub_1", billing_reason, lines: { data: lines } }) as unknown as Stripe.Invoice;
  const line = (price: string, amount: number, proration = false) => ({ price: { id: price }, amount, proration });

  it("grants the monthly credits on subscription_create and subscription_cycle", async () => {
    await handleInvoicePaymentSucceeded(invoice("subscription_create", [line("price_starter", 900)]), "evt_1");
    await handleInvoicePaymentSucceeded(invoice("subscription_cycle", [line("price_starter", 900)]), "evt_2");
    expect(balance()).toBe(20_000);
    expect(db.users[0].plan).toBe("sub_starter");
  });

  it("a portal plan switch (subscription_update proration invoice) sets the new plan without a second month of credits", async () => {
    await handleInvoicePaymentSucceeded(invoice("subscription_create", [line("price_starter", 900)]), "evt_1");
    await handleInvoicePaymentSucceeded(
      invoice("subscription_update", [line("price_starter", -600, true), line("price_creator", 1900, true)]),
      "evt_2",
    );
    expect(db.users[0].plan).toBe("sub_creator");
    expect(balance()).toBe(10_000);
  });

  it("the next cycle after a switch grants the new plan even though the old plan's credit line comes first", async () => {
    await handleInvoicePaymentSucceeded(
      invoice("subscription_cycle", [line("price_starter", -600, true), line("price_creator", 1900, true), line("price_creator", 2900)]),
      "evt_3",
    );
    expect(db.users[0].plan).toBe("sub_creator");
    expect(balance()).toBe(35_000);
  });

  it("records but ignores manual invoices", async () => {
    await handleInvoicePaymentSucceeded(invoice("manual", [line("price_creator", 2900)]), "evt_4");
    expect(balance()).toBe(0);
    expect(db.users[0].plan).toBe("free");
    expect(db.events).toHaveLength(1);
  });

  it("is idempotent on the event id", async () => {
    await handleInvoicePaymentSucceeded(invoice("subscription_cycle", [line("price_starter", 900)]), "evt_1");
    await handleInvoicePaymentSucceeded(invoice("subscription_cycle", [line("price_starter", 900)]), "evt_1");
    expect(balance()).toBe(10_000);
  });

  it("invoiceGrantsCredits", () => {
    expect(["subscription_create", "subscription_cycle"].every(invoiceGrantsCredits)).toBe(true);
    expect(["subscription_update", "manual", "subscription_threshold", null].some(invoiceGrantsCredits)).toBe(false);
  });

  it("subscriptionPriceId reads the 2025+ line shape (pricing.price_details, parent proration flag)", () => {
    expect(
      subscriptionPriceId([
        { amount: -600, pricing: { price_details: { price: "price_starter" } }, parent: { subscription_item_details: { proration: true } } },
        { amount: 2900, pricing: { price_details: { price: "price_creator" } }, parent: { subscription_item_details: { proration: false } } },
      ]),
    ).toBe("price_creator");
  });

  it("subscriptionPriceId keeps a regular line with a zero amount (a 100% coupon) over a proration", () => {
    expect(subscriptionPriceId([line("price_starter", 0)])).toBe("price_starter");
    expect(subscriptionPriceId([line("price_starter", -600, true)])).toBeNull();
  });
});

describe("checkout sessions (M7)", () => {
  const session = (payment_status: string, over: object = {}) =>
    ({ id: "cs_1", mode: "payment", payment_status, metadata: { userId: "u1", sku: "coins_5k" }, ...over }) as unknown as Stripe.Checkout.Session;

  it("grants a bundle paid at checkout", async () => {
    await handleCheckoutSession(session("paid"), "evt_c1", false);
    expect(balance()).toBe(5000);
  });

  it("grants nothing while an async payment is pending, then grants on async_payment_succeeded", async () => {
    await handleCheckoutSession(session("unpaid"), "evt_c1", false);
    expect(balance()).toBe(0);
    await handleCheckoutSession(session("paid"), "evt_c2", true);
    expect(balance()).toBe(5000);
  });

  it("grants one session once even if two paid events arrive", async () => {
    await handleCheckoutSession(session("paid"), "evt_c1", false);
    await handleCheckoutSession(session("paid"), "evt_c2", true);
    await handleCheckoutSession(session("paid"), "evt_c1", false);
    expect(balance()).toBe(5000);
  });

  it("never grants on checkout for a subscription (the invoice does)", async () => {
    await handleCheckoutSession(session("paid", { mode: "subscription", metadata: { userId: "u1", sku: "sub_starter" } }), "evt_c1", false);
    expect(balance()).toBe(0);
    expect(db.events).toHaveLength(1);
  });
});
