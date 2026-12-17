import "server-only";
import { prisma } from "./db";
import { log } from "./logger";
import { deleteUserFiles } from "./r2";
import { requireStripe } from "./stripe";

/** Subscription states that still bill or can bill again. */
const LIVE_STATUSES = new Set(["active", "trialing", "past_due", "unpaid", "incomplete"]);

/**
 * Runs before an account's rows are deleted (they cascade from the user):
 * cancels any subscription that could still charge, then removes the user's
 * stored files. Throws if either fails, so an account is never deleted while
 * its card can still be charged or its files are still online.
 */
export async function cleanUpDeletedAccount(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { stripeCustomerId: true } });
  if (user?.stripeCustomerId) {
    const stripe = requireStripe();
    const subs = await stripe.subscriptions.list({ customer: user.stripeCustomerId, status: "all", limit: 100 });
    for (const sub of subs.data) {
      if (LIVE_STATUSES.has(sub.status)) await stripe.subscriptions.cancel(sub.id);
    }
  }
  try {
    const count = await deleteUserFiles(userId);
    log.info("account files deleted", { userId, count });
  } catch (err) {
    // Files stay reachable by their links, so the account is kept until they can be removed.
    log.error("account file cleanup failed", { userId, err: String(err) });
    throw new Error("Your files could not be removed right now, so the account was kept. Try again in a few minutes.");
  }
}
