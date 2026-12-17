import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireUser, withErrors } from "@/lib/api";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ renderId: string }> };

export interface RenderStatusBody {
  renderId: string;
  status: "queued" | "rendering" | "done" | "failed";
  progress: number;
  shortSide: number;
  watermark: boolean;
  outputUrl: string | null;
  bytes: number | null;
  error: string | null;
}

/** A cloud render's state, for its owner only. */
export const GET = withErrors(async (req: NextRequest, { params }: Ctx) => {
  const user = await requireUser(req);
  const render = await prisma.editorRender.findFirst({ where: { id: (await params).renderId, userId: user.id } });
  if (!render) return jsonError(404, "Render not found", "not_found");
  const body: RenderStatusBody = {
    renderId: render.id,
    status: render.status as RenderStatusBody["status"],
    progress: render.progress,
    shortSide: render.shortSide,
    watermark: render.watermark,
    outputUrl: render.status === "done" ? render.outputUrl : null,
    bytes: render.bytes,
    error: render.error,
  };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
});
