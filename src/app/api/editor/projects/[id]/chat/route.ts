import { NextResponse, type NextRequest } from "next/server";
import { jsonError, requireUser, withErrors } from "@/lib/api";
import { readChat } from "@/lib/editor/chat";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Largest conversation accepted, in bytes of JSON. */
const MAX_CHAT_BYTES = 600_000;

/** Saves the AI editor conversation of one of the user's projects (the whole list, newest last). */
export const PUT = withErrors(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser(req);
  const id = (await params).id;
  const text = await req.text();
  if (text.length > MAX_CHAT_BYTES) return jsonError(413, "This conversation is too long to save.", "too_long");
  let body: { messages?: unknown } | null = null;
  try {
    body = JSON.parse(text) as { messages?: unknown };
  } catch {
    return jsonError(400, "Invalid body", "invalid_body");
  }
  const messages = readChat(body?.messages);
  // updateMany scopes the write to the owner without a separate lookup.
  const { count } = await prisma.editorProject.updateMany({ where: { id, userId: user.id }, data: { chat: messages as object[] } });
  if (!count) return jsonError(404, "Project not found", "not_found");
  return NextResponse.json({ ok: true, saved: messages.length });
});
