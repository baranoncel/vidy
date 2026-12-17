import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { completeJobFromFal, failJob } from "@/lib/jobs";
import { falWebhookSecret, verifyWebhookToken } from "@/lib/fal";
import { hasFalSignatureHeaders, readFalSignatureHeaders, verifyFalSignature } from "@/lib/fal-webhook-signature";
import { log } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * fal's queue callback. Two fences: the per-job token in the URL (an HMAC of
 * the job id with FAL_WEBHOOK_SECRET) and fal's ED25519 signature over the
 * raw body. Production requires both. Outside production a call without
 * signature headers is let through on the token alone, for local tests; a
 * signature that is present must still be valid.
 */
export async function POST(req: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";
  if (!falWebhookSecret()) {
    log.error("fal webhook refused: FAL_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "webhook not configured" }, { status: 503 });
  }
  const url = new URL(req.url);
  const jobId = url.searchParams.get("jobId");
  const token = url.searchParams.get("token");
  if (!jobId || !token) return NextResponse.json({ error: "missing token" }, { status: 400 });
  if (!verifyWebhookToken(jobId, token)) return NextResponse.json({ error: "bad token" }, { status: 401 });

  // Hash the bytes fal sent, not a re-encoding of them.
  const raw = Buffer.from(await req.arrayBuffer());
  const headers = readFalSignatureHeaders(req.headers);
  if (isProd || hasFalSignatureHeaders(headers)) {
    let check;
    try {
      check = await verifyFalSignature(raw, headers);
    } catch (err) {
      // fal retries on 5xx; the status polls and the sweeper finish the job meanwhile.
      log.error("fal webhook: could not load fal's signing keys", { jobId, err: String(err) });
      return NextResponse.json({ error: "cannot verify" }, { status: 503 });
    }
    if (!check.ok) {
      log.warn("fal webhook signature rejected", { jobId, reason: check.reason });
      return NextResponse.json({ error: "bad signature" }, { status: 401 });
    }
  } else {
    log.warn("fal webhook without signature headers accepted outside production", { jobId });
  }

  let body: { status?: string; payload?: unknown; error?: string } = {};
  try {
    body = JSON.parse(raw.toString("utf8"));
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  try {
    if (body.status === "OK" || body.status === "COMPLETED") {
      await completeJobFromFal(jobId, body.payload ?? body);
    } else if (body.status === "ERROR" || body.status === "FAILED") {
      await failJob(jobId, body.error || "fal reported error");
    } else {
      log.debug("fal webhook ignored", { jobId, status: body.status });
    }
  } catch (err) {
    log.error("fal webhook handler failed", { jobId, err: String(err) });
    return NextResponse.json({ error: "handler failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
