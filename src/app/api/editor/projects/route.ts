import { NextResponse, type NextRequest } from "next/server";
import { createEmptyProject, type AspectPreset, ASPECT_PRESETS } from "@/editor/model";
import { jsonError, requireUser, withErrors } from "@/lib/api";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIST_SIZE = 60;

export const GET = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  const projects = await prisma.editorProject.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: LIST_SIZE,
    select: { id: true, name: true, durationMs: true, posterUrl: true, updatedAt: true },
  });
  return NextResponse.json({ projects });
});

/** Creates an empty project; the editor then adds the uploaded clip to it. */
export const POST = withErrors(async (req: NextRequest) => {
  const user = await requireUser(req);
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; aspect?: unknown };
  const aspect = typeof body.aspect === "string" && body.aspect in ASPECT_PRESETS ? (body.aspect as AspectPreset) : "16:9";
  const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 200) : "Untitled project";
  const count = await prisma.editorProject.count({ where: { userId: user.id } });
  if (count >= 500) return jsonError(409, "You have 500 projects. Delete some to make room.", "too_many_projects");
  const row = await prisma.editorProject.create({ data: { userId: user.id, name, data: {} } });
  const project = createEmptyProject({ id: row.id, name, aspect });
  await prisma.editorProject.update({ where: { id: row.id }, data: { data: project as object } });
  return NextResponse.json({ project });
});
