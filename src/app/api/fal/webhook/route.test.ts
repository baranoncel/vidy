import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
const completeJobFromFal = vi.fn();
const failJob = vi.fn();
vi.mock("@/lib/jobs", () => ({ completeJobFromFal, failJob }));
vi.mock("@/lib/logger", () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

const { POST } = await import("./route");
const { resetFalJwksCache } = await import("@/lib/fal-webhook-signature");

const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
const jwk = { kty: "OKP", crv: "Ed25519", x: (publicKey.export({ format: "jwk" }) as { x: string }).x };

const token = (secret: string, jobId: string) => crypto.createHmac("sha256", secret).update(jobId).digest("hex").slice(0, 32);

function request(opts: { secret?: string; signed?: boolean; tamper?: boolean; body?: object } = {}) {
  const body = Buffer.from(JSON.stringify(opts.body ?? { request_id: "r1", status: "OK", payload: { video: { url: "https://v3.fal.media/a.mp4" } } }));
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.signed) {
    const ts = String(Math.floor(Date.now() / 1000));
    const hash = crypto.createHash("sha256").update(body).digest("hex");
    headers["x-fal-webhook-request-id"] = "r1";
    headers["x-fal-webhook-user-id"] = "u1";
    headers["x-fal-webhook-timestamp"] = ts;
    headers["x-fal-webhook-signature"] = crypto.sign(null, Buffer.from(["r1", "u1", ts, hash].join("\n")), privateKey).toString("hex");
  }
  const sent = opts.tamper ? Buffer.from(body.toString().replace("a.mp4", "b.mp4")) : body;
  return new NextRequest(`https://www.example.com/api/fal/webhook?jobId=job1&token=${token(opts.secret ?? "s3cret", "job1")}`, { method: "POST", headers, body: sent });
}

describe("fal webhook route", () => {
  beforeEach(() => {
    resetFalJwksCache();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })));
    completeJobFromFal.mockReset();
    failJob.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("refuses everything in production when FAL_WEBHOOK_SECRET is missing, instead of trusting the 'dev' secret", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FAL_WEBHOOK_SECRET", "");
    const res = await POST(request({ secret: "dev", signed: true }));
    expect(res.status).toBe(503);
    expect(completeJobFromFal).not.toHaveBeenCalled();
  });

  it("completes the job in production with a valid token and fal signature", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FAL_WEBHOOK_SECRET", "s3cret");
    const res = await POST(request({ signed: true }));
    expect(res.status).toBe(200);
    expect(completeJobFromFal).toHaveBeenCalledWith("job1", { video: { url: "https://v3.fal.media/a.mp4" } });
  });

  it("rejects an unsigned call in production even with a valid token", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FAL_WEBHOOK_SECRET", "s3cret");
    expect((await POST(request({ signed: false }))).status).toBe(401);
    expect(completeJobFromFal).not.toHaveBeenCalled();
  });

  it("rejects a body changed after fal signed it", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FAL_WEBHOOK_SECRET", "s3cret");
    expect((await POST(request({ signed: true, tamper: true }))).status).toBe(401);
  });

  it("rejects a wrong token before looking at the body", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FAL_WEBHOOK_SECRET", "s3cret");
    expect((await POST(request({ secret: "other", signed: true }))).status).toBe(401);
  });

  it("answers 503 when fal's keys cannot be loaded, so fal retries", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FAL_WEBHOOK_SECRET", "s3cret");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 503 })));
    expect((await POST(request({ signed: true }))).status).toBe(503);
  });

  it("outside production accepts an unsigned call on the token alone, but still checks a signature that is sent", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("FAL_WEBHOOK_SECRET", "");
    expect((await POST(request({ secret: "dev" }))).status).toBe(200);
    expect((await POST(request({ secret: "dev", signed: true, tamper: true }))).status).toBe(401);
  });

  it("fails the job on an ERROR webhook", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FAL_WEBHOOK_SECRET", "s3cret");
    await POST(request({ signed: true, body: { request_id: "r1", status: "ERROR", error: "Invalid status code: 422" } }));
    expect(failJob).toHaveBeenCalledWith("job1", "Invalid status code: 422");
  });
});
