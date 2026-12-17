import "server-only";
import { fal } from "@fal-ai/client";
import crypto from "node:crypto";

const FAL_KEY = process.env.FAL_KEY || process.env.FAL_API_KEY;

if (FAL_KEY) {
  fal.config({ credentials: FAL_KEY });
}

export function falConfigured(): boolean {
  return !!FAL_KEY;
}

export type FalSubmitOptions = {
  modelSlug: string;
  input: Record<string, unknown>;
  webhookUrl?: string;
};

export type FalSubmitResult = {
  requestId: string;
};

/**
 * Submit a job to fal's queue API. Returns a request_id we can use to poll
 * status / receive the webhook callback.
 */
export async function submitFalJob(opts: FalSubmitOptions): Promise<FalSubmitResult> {
  if (!falConfigured()) {
    throw new Error("FAL_KEY not configured");
  }
  try {
    const { request_id } = await fal.queue.submit(opts.modelSlug, {
      input: opts.input as Record<string, unknown>,
      webhookUrl: opts.webhookUrl,
    });
    return { requestId: request_id };
  } catch (err) {
    const status = providerRefusal(err);
    if (status === null) throw err;
    throw new ProviderUnavailableError(status, `fal refused ${opts.modelSlug} with ${status}: ${JSON.stringify((err as { body?: unknown }).body ?? null)}`);
  }
}

/**
 * fal turned the account itself away (no balance, bad key, concurrency cap),
 * so nothing about the user's request is wrong and retrying later works.
 */
export class ProviderUnavailableError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}

const ACCOUNT_REFUSALS = new Set([401, 402, 403, 429]);

/** The HTTP status of a fal error that refuses the account, or null for any other error. */
export function providerRefusal(err: unknown): number | null {
  if (!err || typeof err !== "object" || !("status" in err)) return null;
  const status = Number((err as { status: unknown }).status);
  return ACCOUNT_REFUSALS.has(status) ? status : null;
}

export async function getFalStatus(modelSlug: string, requestId: string) {
  return fal.queue.status(modelSlug, { requestId, logs: false });
}

/**
 * The model's output for a finished queue request. The client wraps it as
 * { data, requestId }; this returns `data`, the same object the webhook
 * delivers as `payload`, so both completion paths read one shape.
 */
export async function getFalResult<T = unknown>(modelSlug: string, requestId: string): Promise<T> {
  const result = await fal.queue.result(modelSlug, { requestId });
  return unwrapFalResult(result) as T;
}

export function unwrapFalResult(result: unknown): unknown {
  if (result && typeof result === "object" && "data" in result && "requestId" in result) {
    return (result as { data: unknown }).data;
  }
  return result;
}

/**
 * Submit + wait synchronously. Use only for small/fast models inside the
 * agent executor when latency is acceptable; prefer queue+webhook for video.
 */
export async function runFalSync<T = unknown>(modelSlug: string, input: Record<string, unknown>): Promise<T> {
  if (!falConfigured()) throw new Error("FAL_KEY not configured");
  const result = await fal.subscribe(modelSlug, { input, logs: false });
  return result as T;
}

/**
 * Verify the HMAC signature on a fal queue webhook callback. fal posts the raw
 * body; we hash it with the shared secret and compare to the signature header.
 */
export function verifyFalWebhook(rawBody: string, signature: string | null): boolean {
  const secret = process.env.FAL_WEBHOOK_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production"; // permit in dev
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

/** The URL of a fal file object, or of the first file in a list of them. */
function fileUrl(value: unknown): string | null {
  const file = Array.isArray(value) ? value[0] : value;
  if (!file || typeof file !== "object") return null;
  const url = (file as Record<string, unknown>).url;
  return typeof url === "string" && url ? url : null;
}

/** Output keys checked for each kind of media, most specific first. */
const OUTPUT_KEYS = { video: ["video"], audio: ["audio", "audios"], image: ["image", "images"] } as const;
type OutputKind = keyof typeof OUTPUT_KEYS;

/**
 * Resolve the most useful URL out of a fal model output payload.
 * Different models use different shapes; we look at the common ones. Some
 * return both a video and an audio file (Kling video to audio): `prefer`
 * picks the one the tool shows, and the others are fallbacks.
 */
export function extractOutputUrl(payload: unknown, prefer?: OutputKind): string | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;

  const order: OutputKind[] = prefer ? [prefer, ...(["video", "audio", "image"] as const).filter((k) => k !== prefer)] : ["video", "audio", "image"];
  for (const kind of order) {
    for (const key of OUTPUT_KEYS[kind]) {
      const url = fileUrl(p[key]);
      if (url) return url;
    }
  }
  if (typeof p.url === "string") return p.url;
  return fileUrl(p.frames);
}

export function buildWebhookUrl(jobId: string): string {
  const base = process.env.FAL_WEBHOOK_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const secret = process.env.FAL_WEBHOOK_SECRET || "dev";
  const token = crypto.createHmac("sha256", secret).update(jobId).digest("hex").slice(0, 32);
  return `${base.replace(/\/$/, "")}/api/fal/webhook?jobId=${jobId}&token=${token}`;
}

export function verifyWebhookToken(jobId: string, token: string): boolean {
  const secret = process.env.FAL_WEBHOOK_SECRET || "dev";
  const expected = crypto.createHmac("sha256", secret).update(jobId).digest("hex").slice(0, 32);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
  } catch {
    return false;
  }
}
