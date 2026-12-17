import "server-only";
import { jsonError } from "../api";
import { InsufficientCoinsError, debitCoinsOrThrow, refundCoins } from "../coins";
import { log } from "../logger";
import { CREATIVE_MODEL, PLAN_COINS } from "./planner";

/**
 * Charges one plan, runs it, and refunds the charge if the plan fails, so a
 * failed plan costs nothing. Answers 402 with the shortfall when the balance
 * is too low, the same shape the tool runs use, so the paywall can open.
 */
export async function chargedPlan<T>(userId: string, what: string, run: () => Promise<T>): Promise<T> {
  try {
    await debitCoinsOrThrow(userId, PLAN_COINS, { modelSlug: `openai/${CREATIVE_MODEL}`, notes: what });
  } catch (err) {
    if (err instanceof InsufficientCoinsError) {
      throw jsonError(402, "Not enough computational credits.", "insufficient_coins", { required: err.required, balance: err.balance });
    }
    throw err;
  }
  try {
    return await run();
  } catch (err) {
    log.error("creative plan failed", { what, err: String(err) });
    await refundCoins(userId, PLAN_COINS, { modelSlug: `openai/${CREATIVE_MODEL}`, notes: `${what} failed, refunded` });
    throw jsonError(502, "The plan could not be written. Your computational credits were refunded. Try again.", "plan_failed");
  }
}
