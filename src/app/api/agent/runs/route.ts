import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireUser, withErrors } from "@/lib/api";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// No POST: the old plan-and-run agent priced its steps from planner-written
// lengths, so a prompt could make a step free. Runs are read-only until it is
// rebuilt on the priced tool route.

export const GET = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  const url = new URL(req.url);
  const limit = Math.min(Number(url.searchParams.get("limit") || 25), 100);
  const rows = await prisma.agentRun.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, prompt: true, templateId: true, status: true, totalEstCoins: true, finalOutputUrl: true, createdAt: true, completedAt: true },
  });
  return NextResponse.json({ runs: rows });
});
