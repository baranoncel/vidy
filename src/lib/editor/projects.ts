import "server-only";
import { parseProject, ProjectValidationError, projectDurationMs, type Project } from "@/editor/model";
import { prisma } from "@/lib/db";
import { readChat, type StoredMessage } from "./chat";

/** Largest project document accepted, in bytes of JSON (long transcripts dominate). */
export const MAX_PROJECT_BYTES = 4_000_000;

export class ProjectInputError extends Error {}

/** Parses an untrusted project document; throws ProjectInputError with a readable reason. */
export function readProject(json: unknown): Project {
  const size = JSON.stringify(json ?? null).length;
  if (size > MAX_PROJECT_BYTES) throw new ProjectInputError("This project is too large to save.");
  try {
    return parseProject(json);
  } catch (err) {
    if (err instanceof ProjectValidationError) throw new ProjectInputError(err.message);
    throw new ProjectInputError("The project could not be read.");
  }
}

export async function findOwnProject(userId: string, id: string) {
  return prisma.editorProject.findFirst({ where: { id, userId } });
}

export async function saveProject(userId: string, project: Project, posterUrl?: string | null) {
  return prisma.editorProject.update({
    where: { id: project.id, userId },
    data: { name: project.name.slice(0, 200) || "Untitled project", data: project as object, durationMs: projectDurationMs(project), ...(posterUrl !== undefined ? { posterUrl } : {}) },
  });
}

/** Adds messages to a project's stored conversation; a message whose id is already there replaces it. */
export async function appendChat(userId: string, id: string, add: StoredMessage[]): Promise<void> {
  const row = await prisma.editorProject.findFirst({ where: { id, userId }, select: { chat: true } });
  if (!row) return;
  const ids = new Set(add.map((m) => m.id));
  const chat = readChat([...readChat(row.chat).filter((m) => !ids.has(m.id)), ...add]);
  await prisma.editorProject.updateMany({ where: { id, userId }, data: { chat: chat as object[] } });
}
