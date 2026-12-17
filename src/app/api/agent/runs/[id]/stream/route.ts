import type { NextRequest } from "next/server";
import { enforceLimit, jsonError, requireUser } from "@/lib/api";
import { acquireStreamSlot } from "@/lib/stream-slots";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const POLL_MS = 1500;
const TIMEOUT_MS = 15 * 60 * 1000;

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let user;
  try {
    user = await requireUser(req);
  } catch (err) {
    return err as Response;
  }
  const { id } = await params;
  const run = await prisma.agentRun.findUnique({ where: { id } });
  if (!run || run.userId !== user.id) return jsonError(404, "Not found", "not_found");
  try {
    await enforceLimit(req, "stream", user.id);
  } catch (err) {
    return err as Response;
  }
  const release = acquireStreamSlot(user.id);
  if (!release) return jsonError(429, "Too many live updates are open. Close another tab and try again.", "too_many_streams");

  const encoder = new TextEncoder();
  // Stops polling when the client goes away, so the slot is freed at once.
  let closed = false;
  req.signal.addEventListener("abort", () => (closed = true), { once: true });
  const stream = new ReadableStream({
    cancel() {
      closed = true;
    },
    async start(controller) {
      try {
        const startedAt = Date.now();
        let lastSnapshot = "";
        const send = (event: string, data: unknown) => {
          if (closed) return;
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };

        while (!closed) {
          const fresh = await prisma.agentRun.findUnique({
            where: { id },
            include: { steps: { orderBy: { stepIndex: "asc" } } },
          });
          if (!fresh) {
            send("run-error", { message: "Run vanished" });
            break;
          }
          const stepsSnapshot = fresh.steps.map((s) => `${s.status}:${s.outputUrl ?? ""}`).join("|");
          const snapshot = `${fresh.status}|${fresh.finalOutputUrl ?? ""}|${fresh.totalFinalCoins ?? ""}|${stepsSnapshot}`;
          if (snapshot !== lastSnapshot) {
            lastSnapshot = snapshot;
            send("update", {
              status: fresh.status,
              finalOutputUrl: fresh.finalOutputUrl,
              errorMessage: fresh.errorMessage,
              totalEstCoins: fresh.totalEstCoins,
              totalFinalCoins: fresh.totalFinalCoins,
              steps: fresh.steps.map((s) => ({
                stepKey: s.stepKey,
                modelSlug: s.modelSlug,
                status: s.status,
                outputUrl: s.outputUrl,
                errorMessage: s.errorMessage,
              })),
            });
          }
          if (fresh.status === "completed" || fresh.status === "failed" || fresh.status === "cancelled") {
            send("done", { status: fresh.status });
            break;
          }
          if (Date.now() - startedAt > TIMEOUT_MS) {
            send("timeout", { message: "Stream timeout" });
            break;
          }
          await new Promise((r) => setTimeout(r, POLL_MS));
        }
      } finally {
        release();
        if (!closed) controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
}
