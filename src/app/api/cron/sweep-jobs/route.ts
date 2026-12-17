import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { sweepStaleJobs } from "@/lib/job-sweeper";
import { log } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Leaves room to answer before maxDuration. */
const BUDGET_MS = 50_000;

/** Vercel Cron (vercel.json): finishes or refunds jobs whose fal webhook never came. */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET) {
    log.error("cron sweep refused: CRON_SECRET is not set");
    return NextResponse.json({ error: "cron not configured" }, { status: 503 });
  }
  if (!cronAuthorized(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await sweepStaleJobs({ limit: 50, deadline: Date.now() + BUDGET_MS });
  if (result.checked) log.info("cron job sweep", { ...result });
  return NextResponse.json(result);
}
