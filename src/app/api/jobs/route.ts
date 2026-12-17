import { after, NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireUser, withErrors } from "@/lib/api";
import { prisma } from "@/lib/db";
import { sweepUserStaleJobs } from "@/lib/job-sweeper";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// No POST: jobs are created only by the priced tool route (/api/tools/[id]/run)
// and the agent executor, which call submitJob on the server. A public POST
// here priced from client-sent lengths and let any account run fal for free.

export const GET = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  const url = new URL(req.url);
  const feature = url.searchParams.get("feature") || undefined;
  const limit = Math.min(Number(url.searchParams.get("limit") || 50), 200);

  // A list read is when stuck jobs show: finish or refund them after answering (throttled, never throws).
  after(() => sweepUserStaleJobs(user.id));

  const rows = await prisma.job.findMany({
    where: { userId: user.id, ...(feature ? { feature } : {}) },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      feature: true,
      modelSlug: true,
      status: true,
      outputUrl: true,
      estCoins: true,
      finalCoins: true,
      errorMessage: true,
      createdAt: true,
      completedAt: true,
    },
  });
  return NextResponse.json({ jobs: rows });
});
