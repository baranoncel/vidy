import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createEmptyProject, parseProject, type Project } from "@/editor/model";
import { EditorWorkspace } from "@/editor/ui/EditorWorkspace";
import type { RecentProject } from "@/editor/ui/EditorStart";
import { LOCAL_PROJECT_ID } from "@/editor/ui/store";
import { prisma } from "@/lib/db";
import { findOwnProject } from "@/lib/editor/projects";
import { getServerUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI video editor", robots: { index: false, follow: false } };

/**
 * /app/editor/new opens a fresh, unsaved project that anyone can look at; it
 * is created on the server the first time the visitor adds a file or asks
 * the AI. Any other id must be the signed-in user's own project.
 */
export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getServerUser();
  let project: Project;
  let recent: RecentProject[] = [];
  if (id === "new") {
    project = createEmptyProject({ id: LOCAL_PROJECT_ID, name: "Untitled video" });
    if (user) {
      const rows = await prisma.editorProject.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, take: 12, select: { id: true, name: true, durationMs: true, updatedAt: true } });
      recent = rows.map((r) => ({ id: r.id, name: r.name, durationMs: r.durationMs, updatedAt: r.updatedAt.toISOString() }));
    }
  } else {
    if (!user) notFound();
    const row = await findOwnProject(user.id, id);
    if (!row) notFound();
    project = parseProject(row.data);
  }
  return <EditorWorkspace initial={project} signedIn={!!user} recent={recent} />;
}
