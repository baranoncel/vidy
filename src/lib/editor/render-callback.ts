/**
 * The render job reports back over HTTPS. Each report is signed with
 * HMAC-SHA256 over the exact request body using a secret only the app and the
 * job hold, and carries a timestamp so an old report can't be replayed.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const SIGNATURE_HEADER = "x-vidy-signature";
/** Reports older (or further in the future) than this are refused. */
export const CALLBACK_MAX_SKEW_MS = 15 * 60_000;

export const RenderCallbackSchema = z.discriminatedUnion("status", [
  z.object({ renderId: z.string().min(1).max(64), ts: z.number().int(), status: z.literal("rendering"), progress: z.number().min(0).max(1) }),
  z.object({
    renderId: z.string().min(1).max(64),
    ts: z.number().int(),
    status: z.literal("done"),
    outputKey: z.string().min(1).max(300),
    bytes: z.number().int().positive(),
  }),
  z.object({ renderId: z.string().min(1).max(64), ts: z.number().int(), status: z.literal("failed"), error: z.string().max(500) }),
]);
export type RenderCallback = z.infer<typeof RenderCallbackSchema>;

export function signBody(body: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
}

/** Constant-time check of a signature header against the raw body. */
export function verifySignature(body: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  const expected = Buffer.from(signBody(body, secret), "utf8");
  const given = Buffer.from(header, "utf8");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function isFresh(ts: number, now = Date.now()): boolean {
  return Math.abs(now - ts) <= CALLBACK_MAX_SKEW_MS;
}

type RenderStatus = "queued" | "rendering" | "done" | "failed";

/**
 * How a report changes a stored render, or null to ignore it. Finished renders
 * never change again, progress never goes backwards, and a report can only
 * name the one output key that belongs to this render.
 */
export function applyCallback(
  current: { status: RenderStatus; progress: number },
  report: RenderCallback,
  expectedOutputKey: string,
): { status: RenderStatus; progress: number; outputKey?: string; bytes?: number; error?: string } | null {
  if (current.status === "done" || current.status === "failed") return null;
  switch (report.status) {
    case "rendering":
      return report.progress > current.progress || current.status === "queued" ? { status: "rendering", progress: Math.max(current.progress, report.progress) } : null;
    case "done":
      if (report.outputKey !== expectedOutputKey) return { status: "failed", progress: current.progress, error: "The render wrote to an unexpected place." };
      return { status: "done", progress: 1, outputKey: report.outputKey, bytes: report.bytes };
    case "failed":
      return { status: "failed", progress: current.progress, error: report.error.slice(0, 500) };
  }
}
