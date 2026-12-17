import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { log } from "@/lib/logger";
import { handleChargeRefunded, handleCheckoutSession, handleInvoicePaymentSucceeded, handleSubscriptionCancelled } from "@/lib/stripe-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!stripe) return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook secret missing" }, { status: 500 });

  const body = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    log.error("Stripe webhook signature failed", { err: String(err) });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutSession(event.data.object as Stripe.Checkout.Session, event.id, false);
        break;
      case "checkout.session.async_payment_succeeded":
        await handleCheckoutSession(event.data.object as Stripe.Checkout.Session, event.id, true);
        break;
      case "checkout.session.async_payment_failed":
        log.warn("checkout async payment failed; nothing granted", { sessionId: (event.data.object as Stripe.Checkout.Session).id });
        break;
      case "invoice.payment_succeeded":
        await handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice, event.id);
        break;
      case "customer.subscription.deleted":
        await handleSubscriptionCancelled(event.data.object as Stripe.Subscription, event.id);
        break;
      case "charge.refunded":
        await handleChargeRefunded(event.data.object as Stripe.Charge, event.id);
        break;
      default:
        log.debug("Unhandled stripe event", { type: event.type });
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    log.error("Stripe webhook handler failed", { err: String(err), type: event.type });
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}
