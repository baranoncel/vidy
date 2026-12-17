import { NextResponse, type NextRequest } from "next/server";
import { jsonError, withErrors } from "@/lib/api";
import { prisma } from "@/lib/db";
import { cloudRenderConfig } from "@/lib/editor/cloud-render";
import { RenderCallbackSchema, SIGNATURE_HEADER, applyCallback, isFresh, verifySignature } from "@/lib/editor/render-callback";
import { renderKeys } from "@/lib/editor/render-policy";
import { publicUrlFor } from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 4_000;

/**
 * Progress and results from the render job. Only signed, fresh reports are
 * read; a finished render never changes again, and the only output accepted
 * is the one key that belongs to that render under its owner's prefix.
 */
export const POST = withErrors(async (req: NextRequest) => {
  const config = cloudRenderConfig();
  if (!config) return jsonError(503, "Cloud rendering is off", "render_unavailable");
  const raw = await req.text();
  if (raw.length > MAX_BODY) return jsonError(413, "Report too large", "too_large");
  if (!verifySignature(raw, req.headers.get(SIGNATURE_HEADER), config.callbackSecret)) return jsonError(401, "Bad signature", "bad_signature");

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON", "invalid_body");
  }
  const parsed = RenderCallbackSchema.safeParse(json);
  if (!parsed.success) return jsonError(400, "Invalid report", "invalid_body");
  const report = parsed.data;
  if (!isFresh(report.ts)) return jsonError(400, "Stale report", "stale");

  const render = await prisma.editorRender.findUnique({ where: { id: report.renderId } });
  if (!render) return jsonError(404, "Render not found", "not_found");
  const next = applyCallback({ status: render.status as "queued", progress: render.progress }, report, renderKeys(render.userId, render.id).output);
  if (!next) return NextResponse.json({ ok: true, ignored: true });

  // Only an unfinished render changes, and progress never moves back, even when reports race.
  await prisma.editorRender.updateMany({
    where: { id: render.id, status: { in: ["queued", "rendering"] }, ...(next.status === "rendering" ? { progress: { lte: next.progress } } : {}) },
    data: {
      status: next.status,
      progress: next.progress,
      ...(next.outputKey ? { outputUrl: publicUrlFor(next.outputKey), bytes: next.bytes } : {}),
      ...(next.error ? { error: next.error } : {}),
    },
  });
  return NextResponse.json({ ok: true });
});
