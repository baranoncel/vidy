import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const prisma = { job: { findUnique: vi.fn(), updateMany: vi.fn() } };
vi.mock("./db", () => ({ prisma }));
const reconcileCoins = vi.fn();
const refundCoins = vi.fn();
vi.mock("./coins", () => ({ reconcileCoins, refundCoins, debitCoinsOrThrow: vi.fn() }));
vi.mock("./r2", () => ({
  downloadToBuffer: vi.fn(async () => ({ buffer: Buffer.from("x"), contentType: "video/mp4" })),
  inferExtFromContentType: () => "mp4",
  jobOutputKey: () => "users/u1/jobs/j1/output.mp4",
  publicUrlFor: (k: string) => `https://cdn.example.com/${k}`,
  putToR2: vi.fn(),
}));
vi.mock("./logger", () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

const { completeJobFromFal } = await import("./jobs");

const open = { id: "j1", userId: "u1", feature: "video", modelSlug: "fal-ai/x", status: "running", estCoins: 500, estFalUsd: 0.2 };
const payload = { video: { url: "https://v3.fal.media/out.mp4" }, cost: 0.1 };

describe("completeJobFromFal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reconciles once when it is the caller that closes the job", async () => {
    prisma.job.findUnique.mockResolvedValue(open);
    prisma.job.updateMany.mockResolvedValue({ count: 1 });
    await completeJobFromFal("j1", payload);
    expect(prisma.job.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "j1", status: { in: ["queued", "running"] } } }));
    expect(reconcileCoins).toHaveBeenCalledTimes(1);
  });

  it("does not reconcile again when the webhook and the sweeper race and another caller closed it", async () => {
    prisma.job.findUnique.mockResolvedValue(open);
    prisma.job.updateMany.mockResolvedValue({ count: 0 });
    await completeJobFromFal("j1", payload);
    expect(reconcileCoins).not.toHaveBeenCalled();
    expect(refundCoins).not.toHaveBeenCalled();
  });

  it("does nothing for a job already failed and refunded", async () => {
    prisma.job.findUnique.mockResolvedValue({ ...open, status: "failed" });
    await completeJobFromFal("j1", payload);
    expect(prisma.job.updateMany).not.toHaveBeenCalled();
  });
});
