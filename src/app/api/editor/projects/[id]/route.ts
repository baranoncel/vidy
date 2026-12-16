import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireUser, withErrors } from "@/lib/api";
import { prisma } from "@/lib/db";
import { findOwnProject, ProjectInputError, readProject, saveProject } from "@/lib/editor/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withErrors(async (req: NextRequest, { params }: Ctx) => {
  const user = await requireUser(req);
  const row = await findOwnProject(user.id, (await params).id);
  if (!row) return jsonError(404, "Project not found", "not_found");
  return NextResponse.json({ project: row.data, updatedAt: row.updatedAt });
});

export const PUT = withErrors(async (req: NextRequest, { params }: Ctx) => {
  const user = await requireUser(req);
  const id = (await params).id;
  if (!(await findOwnProject(user.id, id))) return jsonError(404, "Project not found", "not_found");
  const body = (await req.json().catch(() => null)) as { project?: unknown; posterUrl?: unknown } | null;
  try {
    const project = readProject(body?.project);
    if (project.id !== id) return jsonError(400, "Project id does not match", "invalid_body");
    const posterUrl = typeof body?.posterUrl === "string" && /^https:\/\//.test(body.posterUrl) ? body.posterUrl : undefined;
    const row = await saveProject(user.id, project, posterUrl);
    return NextResponse.json({ updatedAt: row.updatedAt });
  } catch (err) {
    if (err instanceof ProjectInputError) return jsonError(422, err.message, "invalid_project");
    throw err;
  }
});

export const DELETE = withErrors(async (req: NextRequest, { params }: Ctx) => {
  const user = await requireUser(req);
  const { count } = await prisma.editorProject.deleteMany({ where: { id: (await params).id, userId: user.id } });
  return count ? NextResponse.json({ ok: true }) : jsonError(404, "Project not found", "not_found");
});
