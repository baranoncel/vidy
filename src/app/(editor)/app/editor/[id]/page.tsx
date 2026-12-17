import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createEmptyProject, parseProject, type Project } from "@/editor/model";
import { EditorWorkspace } from "@/editor/ui/EditorWorkspace";
import type { RecentProject } from "@/editor/ui/EditorStart";
import { LOCAL_PROJECT_ID } from "@/editor/ui/store";
import { prisma } from "@/lib/db";
import { readChat, type StoredMessage } from "@/lib/editor/chat";
import { findOwnProject } from "@/lib/editor/projects";
import { getServerUser } from "@/lib/session";
import { exportPolicy } from "@/lib/plan-perks";
import { planForUser } from "@/lib/plans";
import { AGENT_FAQ } from "@/editor/ui/StartAbout";
import { STATIC_PAGES } from "@/lib/public-pages";
import { breadcrumbLd, faqLd, jsonLd, pageMetadata, softwareApplicationLd, url } from "@/lib/seo";

export const dynamic = "force-dynamic";

const RECENT_PROJECTS = 12;

/** The project's first video or image, shown as its thumbnail in the project list. */
function firstVisual(data: unknown): RecentProject["thumb"] {
  const assets = (data as { assets?: Record<string, { kind?: unknown; src?: unknown }> } | null)?.assets;
  for (const a of Object.values(assets ?? {})) {
    if ((a.kind === "video" || a.kind === "image") && typeof a.src === "string" && a.src.startsWith("https://")) return { kind: a.kind, src: a.src };
  }
  return null;
}
const AGENT_PATH = "/app/editor/new";

/** The start screen is the public AI video agent page; a project of one's own is private. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const page = STATIC_PAGES.find((p) => p.path === AGENT_PATH);
  if (id === "new" && page) return pageMetadata(page);
  return { title: "AI video editor", robots: { index: false, follow: false } };
}

/**
 * /app/editor/new opens a fresh, unsaved project that anyone can look at; it
 * is created on the server the first time the visitor adds a file or asks
 * the AI. Any other id must be the signed-in user's own project.
 */
export default async function EditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ prompt?: string | string[] }> }) {
  const { id } = await params;
  const rawPrompt = (await searchParams).prompt;
  const startPrompt = typeof rawPrompt === "string" ? rawPrompt.slice(0, 2000) : undefined;
  const user = await getServerUser();
  let project: Project;
  let chat: StoredMessage[] = [];
  let recent: RecentProject[] = [];
  if (id === "new") {
    project = createEmptyProject({ id: LOCAL_PROJECT_ID, name: "Untitled video" });
    if (user) {
      const rows = await prisma.editorProject.findMany({
        where: { userId: user.id },
        orderBy: { updatedAt: "desc" },
        take: RECENT_PROJECTS,
        select: { id: true, name: true, durationMs: true, updatedAt: true, chat: true, data: true },
      });
      recent = rows.map((r) => {
        const messages = readChat(r.chat);
        return {
          id: r.id,
          name: r.name,
          durationMs: r.durationMs,
          updatedAt: r.updatedAt.toISOString(),
          thumb: firstVisual(r.data),
          prompt: messages.find((m) => m.role === "user")?.text.slice(0, 140) ?? null,
          turns: messages.filter((m) => m.role === "user").length,
        };
      });
    }
  } else {
    if (!user) notFound();
    const row = await findOwnProject(user.id, id);
    if (!row) notFound();
    project = parseProject(row.data);
    chat = readChat(row.chat);
  }
  const policy = exportPolicy(planForUser({ plan: (user as { plan?: string } | null)?.plan }));
  const workspace = <EditorWorkspace initial={project} initialChat={chat} signedIn={!!user} recent={recent} startPrompt={startPrompt} exportPolicy={policy} />;
  if (id !== "new") return workspace;
  const ld = [
    { ...softwareApplicationLd(), name: "Vidy AI Video Agent", url: url(AGENT_PATH) },
    faqLd(AGENT_FAQ),
    breadcrumbLd([
      { name: "Vidy", path: "/" },
      { name: "AI Video Agent", path: AGENT_PATH },
    ]),
  ];
  return (
    <>
      {ld.map((obj, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(obj) }} />
      ))}
      {workspace}
    </>
  );
}
