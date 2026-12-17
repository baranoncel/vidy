import { createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildAssertion, parseServiceAccountKey } from "../gcp/service-account";
import { PLANS } from "../plans";
import { RenderCallbackSchema, applyCallback, isFresh, signBody, verifySignature } from "./render-callback";
import { RenderRequestSchema, decideRender, renderKeys } from "./render-policy";

const VERTICAL = { width: 1080, height: 1920, durationMs: 30_000 };

describe("cloud render policy", () => {
  it("forces the watermark on Free even though the client cannot ask for it", () => {
    const d = decideRender(PLANS.free, VERTICAL, { shortSide: 720 });
    expect(d).toMatchObject({ ok: true, shortSide: 720, watermark: true, width: 720, height: 1280 });
  });

  it("never watermarks a paid plan", () => {
    expect(decideRender(PLANS.starter, VERTICAL, { shortSide: 1080 })).toMatchObject({ ok: true, watermark: false, width: 1080, height: 1920 });
  });

  it("refuses a size above the plan's cap", () => {
    expect(decideRender(PLANS.free, VERTICAL, { shortSide: 1080 })).toMatchObject({ ok: false, status: 403, code: "size_not_in_plan" });
    expect(decideRender(PLANS.starter, VERTICAL, { shortSide: 2160 })).toMatchObject({ ok: false, code: "size_not_in_plan" });
  });

  it("allows 4K on Creator and scales a 1080p timeline up", () => {
    expect(decideRender(PLANS.creator, { width: 1920, height: 1080, durationMs: 5_000 }, { shortSide: 2160 })).toMatchObject({ ok: true, scale: 2, width: 3840, height: 2160 });
  });

  it("refuses a project longer than the plan allows", () => {
    expect(decideRender(PLANS.free, { ...VERTICAL, durationMs: 10 * 60_000 + 1 }, { shortSide: 720 })).toMatchObject({ ok: false, code: "too_long" });
    expect(decideRender(PLANS.free, { ...VERTICAL, durationMs: 10 * 60_000 }, { shortSide: 720 })).toMatchObject({ ok: true });
  });

  it("refuses an empty project", () => {
    expect(decideRender(PLANS.studio, { ...VERTICAL, durationMs: 0 }, { shortSide: 720 })).toMatchObject({ ok: false, code: "empty_project" });
  });

  it("accepts only the three sizes", () => {
    expect(RenderRequestSchema.safeParse({ shortSide: 1080 }).success).toBe(true);
    for (const bad of [{ shortSide: 4320 }, { shortSide: "1080" }, {}, null, { shortSide: 1080.5 }]) expect(RenderRequestSchema.safeParse(bad).success).toBe(false);
  });

  it("keeps a render's files under its owner's prefix", () => {
    expect(renderKeys("user_12345678", "r1")).toEqual({ input: "users/user_12345678/renders/r1/input.json", output: "users/user_12345678/renders/r1/output.mp4" });
  });
});

describe("render callback signature", () => {
  const secret = "s".repeat(40);
  const body = JSON.stringify({ renderId: "r1", ts: 1, status: "rendering", progress: 0.5 });

  it("accepts the exact body signed with the secret", () => {
    expect(verifySignature(body, signBody(body, secret), secret)).toBe(true);
  });

  it("rejects a changed body, a wrong secret, a missing or malformed header", () => {
    expect(verifySignature(`${body} `, signBody(body, secret), secret)).toBe(false);
    expect(verifySignature(body, signBody(body, "x".repeat(40)), secret)).toBe(false);
    expect(verifySignature(body, null, secret)).toBe(false);
    expect(verifySignature(body, "sha256=abc", secret)).toBe(false);
    expect(verifySignature(body, signBody(body, secret), "")).toBe(false);
  });

  it("refuses reports older or newer than 15 minutes", () => {
    const now = 1_800_000_000_000;
    expect(isFresh(now - 14 * 60_000, now)).toBe(true);
    expect(isFresh(now - 16 * 60_000, now)).toBe(false);
    expect(isFresh(now + 16 * 60_000, now)).toBe(false);
  });

  it("validates the report shape", () => {
    expect(RenderCallbackSchema.safeParse({ renderId: "r1", ts: 1, status: "done", outputKey: "k", bytes: 10 }).success).toBe(true);
    expect(RenderCallbackSchema.safeParse({ renderId: "r1", ts: 1, status: "done", outputKey: "k" }).success).toBe(false);
    expect(RenderCallbackSchema.safeParse({ renderId: "r1", ts: 1, status: "rendering", progress: 2 }).success).toBe(false);
    expect(RenderCallbackSchema.safeParse({ renderId: "r1", ts: 1, status: "deleted" }).success).toBe(false);
  });
});

describe("applying render reports", () => {
  const out = "users/u/renders/r1/output.mp4";
  const at = (status: "queued" | "rendering" | "done" | "failed", progress = 0) => ({ status, progress });

  it("moves a queued render to rendering and keeps progress going forward", () => {
    expect(applyCallback(at("queued"), { renderId: "r1", ts: 1, status: "rendering", progress: 0 }, out)).toEqual({ status: "rendering", progress: 0 });
    expect(applyCallback(at("rendering", 0.5), { renderId: "r1", ts: 1, status: "rendering", progress: 0.3 }, out)).toBeNull();
    expect(applyCallback(at("rendering", 0.5), { renderId: "r1", ts: 1, status: "rendering", progress: 0.6 }, out)).toEqual({ status: "rendering", progress: 0.6 });
  });

  it("finishes only with this render's own output key", () => {
    expect(applyCallback(at("rendering", 0.9), { renderId: "r1", ts: 1, status: "done", outputKey: out, bytes: 5 }, out)).toEqual({ status: "done", progress: 1, outputKey: out, bytes: 5 });
    expect(applyCallback(at("rendering"), { renderId: "r1", ts: 1, status: "done", outputKey: "users/other/renders/r1/output.mp4", bytes: 5 }, out)).toMatchObject({ status: "failed" });
  });

  it("never changes a finished render", () => {
    expect(applyCallback(at("done", 1), { renderId: "r1", ts: 1, status: "failed", error: "x" }, out)).toBeNull();
    expect(applyCallback(at("failed"), { renderId: "r1", ts: 1, status: "done", outputKey: out, bytes: 5 }, out)).toBeNull();
  });
});

describe("Google service account token assertion", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const key = {
    type: "service_account",
    project_id: "vidyai",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    client_email: "render@vidyai.iam.gserviceaccount.com",
  };

  it("reads the key as JSON or base64", () => {
    expect(parseServiceAccountKey(JSON.stringify(key)).client_email).toBe(key.client_email);
    expect(parseServiceAccountKey(Buffer.from(JSON.stringify(key)).toString("base64")).project_id).toBe("vidyai");
    expect(() => parseServiceAccountKey("{}")).toThrow();
    expect(() => parseServiceAccountKey("not json")).toThrow();
  });

  it("builds a signed RS256 JWT for the token endpoint", () => {
    const jwt = buildAssertion(parseServiceAccountKey(JSON.stringify(key)), 1_800_000_000);
    const [h, c, sig] = jwt.split(".");
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    expect(JSON.parse(Buffer.from(c, "base64url").toString())).toEqual({
      iss: key.client_email,
      scope: "https://www.googleapis.com/auth/cloud-platform",
      aud: "https://oauth2.googleapis.com/token",
      iat: 1_800_000_000,
      exp: 1_800_003_600,
    });
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${h}.${c}`);
    expect(verifier.verify(publicKey, Buffer.from(sig, "base64url"))).toBe(true);
  });
});
