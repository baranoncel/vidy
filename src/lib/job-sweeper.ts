import "server-only";
import { prisma } from "./db";
import { cancelFalJob } from "./fal";
import { failJob, refreshJobStatus } from "./jobs";
import { log } from "./logger";

/**
 * Finishes jobs whose fal webhook never arrived. Each stale job is asked
 * about at fal's queue first and completed or failed through the normal
 * paths (completeJobFromFal / failJob, both idempotent). A job fal still has
 * open past the hard cap is cancelled there and failed with a refund.
 *
 * Runs from the Vercel cron (/api/cron/sweep-jobs) and, for one user's own
 * jobs, after they read a job's status.
 */

/** Younger jobs are left to the webhook and the live status polls. */
export const STALE_AFTER_MS = 10 * 60 * 1000;
/** A job fal has not finished after this long is cancelled and refunded. */
export const HARD_CAP_MS = 30 * 60 * 1000;
/** A job that never got a fal request id (the submit crashed) is closed after this long. */
export const UNSUBMITTED_CAP_MS = 10 * 60 * 1000;
/** A user's own jobs are swept at most this often per server instance. */
const USER_SWEEP_EVERY_MS = 60 * 1000;
const OPEN_STATUSES = ["queued", "running"];

export type SweepOutcome = "completed" | "failed" | "timed_out" | "abandoned" | "pending";

export interface SweepableJob {
  id: string;
  userId: string;
  modelSlug: string;
  status: string;
  falRequestId: string | null;
  createdAt: Date;
  startedAt: Date | null;
}

const SWEEP_SELECT = { id: true, userId: true, modelSlug: true, status: true, falRequestId: true, createdAt: true, startedAt: true } as const;

/** Brings one open job up to date, or closes it once it is past its cap. */
export async function sweepJob(job: SweepableJob, now = Date.now()): Promise<SweepOutcome> {
  if (!job.falRequestId) return closeUnsubmitted(job, now);

  const fresh = await refreshJobStatus(job.id);
  if (!fresh) return "failed";
  if (fresh.status === "completed") return "completed";
  if (!OPEN_STATUSES.includes(fresh.status)) return "failed";

  const since = (job.startedAt ?? job.createdAt).getTime();
  if (now - since < HARD_CAP_MS) return "pending";

  // Stop fal working (and billing) on it; it may refuse once running, which is fine.
  await cancelFalJob(job.modelSlug, job.falRequestId).catch((err: unknown) => log.warn("fal cancel failed", { jobId: job.id, err: String(err) }));
  await failJob(job.id, `Timed out: the model did not finish within ${HARD_CAP_MS / 60_000} minutes. Your computational credits were refunded.`);
  log.warn("job timed out and refunded", { jobId: job.id, slug: job.modelSlug });
  return "timed_out";
}

/**
 * The submit never reached fal. Refund only if the debit went through: a job
 * row whose debit failed (or never ran) must not mint credits.
 */
async function closeUnsubmitted(job: SweepableJob, now: number): Promise<SweepOutcome> {
  if (now - job.createdAt.getTime() < UNSUBMITTED_CAP_MS) return "pending";
  const debit = await prisma.coinLedger.findFirst({ where: { jobId: job.id, reason: "spend" }, select: { id: true } });
  const message = "The job could not be started. Try again.";
  if (debit) {
    await failJob(job.id, message);
    return "failed";
  }
  await prisma.job.updateMany({
    where: { id: job.id, status: { in: OPEN_STATUSES } },
    data: { status: "failed", errorMessage: message, completedAt: new Date() },
  });
  return "abandoned";
}

export interface SweepResult {
  checked: number;
  outcomes: Record<SweepOutcome | "error", number>;
}

/** Sweeps the oldest open jobs older than STALE_AFTER_MS, optionally for one user, until the deadline. */
export async function sweepStaleJobs(opts: { userId?: string; limit?: number; now?: number; deadline?: number } = {}): Promise<SweepResult> {
  const now = opts.now ?? Date.now();
  const jobs = await prisma.job.findMany({
    where: { status: { in: OPEN_STATUSES }, createdAt: { lt: new Date(now - STALE_AFTER_MS) }, ...(opts.userId ? { userId: opts.userId } : {}) },
    orderBy: { createdAt: "asc" },
    take: opts.limit ?? 50,
    select: SWEEP_SELECT,
  });
  const outcomes: SweepResult["outcomes"] = { completed: 0, failed: 0, timed_out: 0, abandoned: 0, pending: 0, error: 0 };
  let checked = 0;
  for (const job of jobs) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    checked++;
    try {
      outcomes[await sweepJob(job, now)]++;
    } catch (err) {
      outcomes.error++;
      log.error("job sweep failed", { jobId: job.id, err: String(err) });
    }
  }
  return { checked, outcomes };
}

const lastUserSweep = new Map<string, number>();

/** Sweeps one user's own stale jobs, at most once a minute per instance. Never throws. */
export async function sweepUserStaleJobs(userId: string, now = Date.now()): Promise<SweepResult | null> {
  const last = lastUserSweep.get(userId);
  if (last && now - last < USER_SWEEP_EVERY_MS) return null;
  lastUserSweep.set(userId, now);
  if (lastUserSweep.size > 10_000) lastUserSweep.clear();
  try {
    return await sweepStaleJobs({ userId, limit: 5, now });
  } catch (err) {
    log.error("user job sweep failed", { userId, err: String(err) });
    return null;
  }
}
