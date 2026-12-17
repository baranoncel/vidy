import { NextResponse, type NextRequest } from "next/server";
import { enforceLimit, jsonError, requireUser, withErrors } from "@/lib/api";
import { prisma } from "@/lib/db";
import { cloudRenderConfig, startRenderJob } from "@/lib/editor/cloud-render";
import { ProjectInputError, findOwnProject, readProject } from "@/lib/editor/projects";
import { RENDER_STALE_MS, RenderRequestSchema, decideRender, renderKeys } from "@/lib/editor/render-policy";
import { projectDurationMs } from "@/editor/model";
import { log } from "@/lib/logger";
import { planForUser } from "@/lib/plans";
import { putToR2 } from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Starts a cloud render of the saved project. The size the browser asks for is
 * capped by the plan, the plan alone sets the watermark, and the length limit
 * is checked on the stored project, never on anything the client sends.
 */
export const POST = withErrors(async (req: NextRequest, { params }: Ctx) => {
  const user = await requireUser(req);
  const config = cloudRenderConfig();
  if (!config) return jsonError(503, "Cloud rendering is not available yet. Export in the browser instead.", "render_unavailable");
  await enforceLimit(req, "expensive", user.id);

  const parsed = RenderRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Pick 720p, 1080p or 4K.", "invalid_body");

  const id = (await params).id;
  const row = await findOwnProject(user.id, id);
  if (!row) return jsonError(404, "Project not found", "not_found");
  let project;
  try {
    project = readProject(row.data);
  } catch (err) {
    if (err instanceof ProjectInputError) return jsonError(422, err.message, "invalid_project");
    throw err;
  }

  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { plan: true } });
  const decision = decideRender(planForUser({ plan: account?.plan }), { width: project.width, height: project.height, durationMs: projectDurationMs(project) }, parsed.data);
  if (!decision.ok) return jsonError(decision.status, decision.message, decision.code);

  // One render at a time per person. A job that has been silent too long no longer blocks.
  const staleBefore = new Date(Date.now() - RENDER_STALE_MS);
  await prisma.editorRender.updateMany({
    where: { userId: user.id, status: { in: ["queued", "rendering"] }, updatedAt: { lt: staleBefore } },
    data: { status: "failed", error: "The render stopped responding." },
  });
  const active = await prisma.editorRender.count({ where: { userId: user.id, status: { in: ["queued", "rendering"] } } });
  if (active > 0) return jsonError(429, "A render is already running. Wait for it to finish.", "render_in_progress");

  const render = await prisma.editorRender.create({
    data: { userId: user.id, projectId: id, shortSide: decision.shortSide, watermark: decision.watermark },
  });
  const keys = renderKeys(user.id, render.id);
  try {
    const input = { renderId: render.id, userId: user.id, project, scale: decision.scale, watermark: decision.watermark, outputKey: keys.output };
    await putToR2(keys.input, Buffer.from(JSON.stringify(input)), "application/json", "private, no-store");
    await startRenderJob(config, render.id, keys.input);
  } catch (err) {
    log.error("cloud render start failed", { renderId: render.id, err: String(err) });
    await prisma.editorRender.update({ where: { id: render.id }, data: { status: "failed", error: "The render could not start." } });
    return jsonError(502, "The render could not start. Try again, or export in the browser.", "render_start_failed");
  }
  return NextResponse.json({ renderId: render.id, status: "queued", shortSide: decision.shortSide, watermark: decision.watermark }, { status: 202 });
});
