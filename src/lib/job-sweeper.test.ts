import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const prisma = {
  job: { findMany: vi.fn(), updateMany: vi.fn() },
  coinLedger: { findFirst: vi.fn() },
};
vi.mock("./db", () => ({ prisma }));
const cancelFalJob = vi.fn();
vi.mock("./fal", () => ({ cancelFalJob }));
const failJob = vi.fn();
const refreshJobStatus = vi.fn();
vi.mock("./jobs", () => ({ failJob, refreshJobStatus }));
vi.mock("./logger", () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

const { HARD_CAP_MS, STALE_AFTER_MS, sweepJob, sweepStaleJobs, sweepUserStaleJobs, UNSUBMITTED_CAP_MS } = await import("./job-sweeper");

const NOW = Date.UTC(2026, 11, 17, 12, 0, 0);
const minutesAgo = (m: number) => new Date(NOW - m * 60_000);
const job = (over: Partial<Parameters<typeof sweepJob>[0]> = {}) => ({
  id: "j1",
  userId: "u1",
  modelSlug: "fal-ai/kling-video",
  status: "running",
  falRequestId: "req-1",
  createdAt: minutesAgo(15),
  startedAt: minutesAgo(15),
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  cancelFalJob.mockResolvedValue(undefined);
});

describe("sweepJob", () => {
  it("completes a job fal finished whose webhook was lost, through the normal completion path", async () => {
    refreshJobStatus.mockResolvedValue({ status: "completed" });
    expect(await sweepJob(job(), NOW)).toBe("completed");
    expect(refreshJobStatus).toHaveBeenCalledWith("j1");
    expect(failJob).not.toHaveBeenCalled();
  });

  it("reports a job fal failed (refreshJobStatus already refunded it)", async () => {
    refreshJobStatus.mockResolvedValue({ status: "failed" });
    expect(await sweepJob(job(), NOW)).toBe("failed");
    expect(failJob).not.toHaveBeenCalled();
  });

  it("leaves a job fal is still working on alone under the hard cap", async () => {
    refreshJobStatus.mockResolvedValue({ status: "running" });
    expect(await sweepJob(job({ startedAt: minutesAgo(29) }), NOW)).toBe("pending");
    expect(cancelFalJob).not.toHaveBeenCalled();
    expect(failJob).not.toHaveBeenCalled();
  });

  it("cancels at fal and fails with a refund past the hard cap", async () => {
    refreshJobStatus.mockResolvedValue({ status: "running" });
    expect(await sweepJob(job({ startedAt: new Date(NOW - HARD_CAP_MS - 1) }), NOW)).toBe("timed_out");
    expect(cancelFalJob).toHaveBeenCalledWith("fal-ai/kling-video", "req-1");
    expect(failJob).toHaveBeenCalledWith("j1", expect.stringMatching(/Timed out/));
  });

  it("still fails past the cap when fal refuses the cancel", async () => {
    refreshJobStatus.mockResolvedValue({ status: "running" });
    cancelFalJob.mockRejectedValue(new Error("already running"));
    expect(await sweepJob(job({ startedAt: minutesAgo(31) }), NOW)).toBe("timed_out");
    expect(failJob).toHaveBeenCalled();
  });

  it("refunds a never-submitted job only if its debit went through", async () => {
    prisma.coinLedger.findFirst.mockResolvedValue({ id: "ledger1" });
    expect(await sweepJob(job({ status: "queued", falRequestId: null, startedAt: null, createdAt: new Date(NOW - UNSUBMITTED_CAP_MS - 1) }), NOW)).toBe("failed");
    expect(prisma.coinLedger.findFirst).toHaveBeenCalledWith({ where: { jobId: "j1", reason: "spend" }, select: { id: true } });
    expect(failJob).toHaveBeenCalledWith("j1", expect.any(String));
  });

  it("closes a never-submitted, never-debited job without minting credits", async () => {
    prisma.coinLedger.findFirst.mockResolvedValue(null);
    expect(await sweepJob(job({ status: "queued", falRequestId: null, startedAt: null, createdAt: minutesAgo(11) }), NOW)).toBe("abandoned");
    expect(failJob).not.toHaveBeenCalled();
    expect(prisma.job.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "j1", status: { in: ["queued", "running"] } } }));
  });

  it("gives a just-created unsubmitted job time to submit", async () => {
    expect(await sweepJob(job({ status: "queued", falRequestId: null, startedAt: null, createdAt: minutesAgo(2) }), NOW)).toBe("pending");
    expect(prisma.coinLedger.findFirst).not.toHaveBeenCalled();
  });
});

describe("sweepStaleJobs", () => {
  it("asks only for open jobs older than the stale age, scoped to a user when given", async () => {
    prisma.job.findMany.mockResolvedValue([]);
    await sweepStaleJobs({ userId: "u1", now: NOW, limit: 5 });
    expect(prisma.job.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: { in: ["queued", "running"] }, createdAt: { lt: new Date(NOW - STALE_AFTER_MS) }, userId: "u1" }, take: 5 }),
    );
  });

  it("counts outcomes and keeps going past a job that throws", async () => {
    prisma.job.findMany.mockResolvedValue([job({ id: "a" }), job({ id: "b" })]);
    refreshJobStatus.mockRejectedValueOnce(new Error("db down")).mockResolvedValueOnce({ status: "completed" });
    const r = await sweepStaleJobs({ now: NOW });
    expect(r.checked).toBe(2);
    expect(r.outcomes.error).toBe(1);
    expect(r.outcomes.completed).toBe(1);
  });
});

describe("sweepUserStaleJobs", () => {
  it("runs at most once a minute per user and never throws", async () => {
    prisma.job.findMany.mockRejectedValueOnce(new Error("db down"));
    expect(await sweepUserStaleJobs("u-throttle", NOW)).toBeNull();
    prisma.job.findMany.mockResolvedValue([]);
    expect(await sweepUserStaleJobs("u-throttle", NOW + 30_000)).toBeNull();
    expect(prisma.job.findMany).toHaveBeenCalledTimes(1);
    expect(await sweepUserStaleJobs("u-throttle", NOW + 61_000)).toEqual(expect.objectContaining({ checked: 0 }));
  });
});
