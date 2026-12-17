import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkFalSignature, FAL_JWKS_URL, publicKeyFromJwk, resetFalJwksCache, verifyFalSignature, type FalSignatureHeaders } from "./fal-webhook-signature";

function keypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const x = (publicKey.export({ format: "jwk" }) as { x: string }).x;
  return { privateKey, jwk: { kty: "OKP", crv: "Ed25519", kid: crypto.randomUUID(), x, use: "sig" } };
}

/** Signs like fal: request id, user id, timestamp and hex SHA-256 of the body, joined by newlines. */
function sign(privateKey: crypto.KeyObject, body: Buffer, ts: number, requestId = "req-1", userId = "user-1"): FalSignatureHeaders {
  const hash = crypto.createHash("sha256").update(body).digest("hex");
  const sig = crypto.sign(null, Buffer.from([requestId, userId, String(ts), hash].join("\n")), privateKey).toString("hex");
  return { requestId, userId, timestamp: String(ts), signature: sig };
}

const body = Buffer.from(JSON.stringify({ request_id: "req-1", status: "OK", payload: { video: { url: "https://v3.fal.media/x.mp4" } } }));
const now = 1_800_000_000;

describe("checkFalSignature", () => {
  const { privateKey, jwk } = keypair();
  const key = publicKeyFromJwk(jwk)!;

  it("accepts a webhook signed by a JWKS key", () => {
    expect(checkFalSignature(body, sign(privateKey, body, now), [key], now)).toEqual({ ok: true });
  });
  it("accepts when any one of several keys signed it", () => {
    const other = publicKeyFromJwk(keypair().jwk)!;
    expect(checkFalSignature(body, sign(privateKey, body, now), [other, key], now).ok).toBe(true);
  });
  it("rejects a changed body", () => {
    const h = sign(privateKey, body, now);
    expect(checkFalSignature(Buffer.from(body.toString().replace("x.mp4", "y.mp4")), h, [key], now)).toEqual({ ok: false, reason: "bad_signature" });
  });
  it("rejects a changed request id", () => {
    const h = { ...sign(privateKey, body, now), requestId: "req-2" };
    expect(checkFalSignature(body, h, [key], now).ok).toBe(false);
  });
  it("rejects a signature from a key not in the JWKS", () => {
    expect(checkFalSignature(body, sign(keypair().privateKey, body, now), [key], now)).toEqual({ ok: false, reason: "bad_signature" });
  });
  it("rejects timestamps more than five minutes off, both ways", () => {
    expect(checkFalSignature(body, sign(privateKey, body, now - 301), [key], now)).toEqual({ ok: false, reason: "stale_timestamp" });
    expect(checkFalSignature(body, sign(privateKey, body, now + 301), [key], now)).toEqual({ ok: false, reason: "stale_timestamp" });
    expect(checkFalSignature(body, sign(privateKey, body, now - 299), [key], now).ok).toBe(true);
  });
  it("rejects missing headers and non-hex signatures", () => {
    expect(checkFalSignature(body, { ...sign(privateKey, body, now), userId: null }, [key], now)).toEqual({ ok: false, reason: "missing_headers" });
    expect(checkFalSignature(body, { ...sign(privateKey, body, now), signature: "zz".repeat(64) }, [key], now)).toEqual({ ok: false, reason: "bad_signature" });
  });
});

describe("publicKeyFromJwk", () => {
  it("reads fal's published keys, whose x is base64url with padding (rest.fal.ai JWKS, 2026-12-17)", () => {
    const k = publicKeyFromJwk({ kty: "OKP", crv: "Ed25519", x: "NMOcwQLVF494guGt0sxNwgfdt0_WQCuHwLIXKu4zg4U=" });
    expect(k?.asymmetricKeyType).toBe("ed25519");
  });
  it("skips keys that are not ED25519", () => {
    expect(publicKeyFromJwk({ kty: "RSA", x: "abc" })).toBeNull();
    expect(publicKeyFromJwk({ kty: "OKP", crv: "Ed25519", x: "c2hvcnQ" })).toBeNull();
  });
});

describe("verifyFalSignature", () => {
  beforeEach(() => resetFalJwksCache());
  const jwksResponse = (jwks: object[]) => new Response(JSON.stringify({ keys: jwks }), { status: 200, headers: { "content-type": "application/json" } });

  it("fetches fal's JWKS once and caches it", async () => {
    const { privateKey, jwk } = keypair();
    const fetcher = vi.fn<(url: string) => Promise<Response>>(async () => jwksResponse([jwk]));
    const t = now * 1000;
    expect(await verifyFalSignature(body, sign(privateKey, body, now), { fetcher: fetcher as unknown as typeof fetch, now: t })).toEqual({ ok: true });
    expect(await verifyFalSignature(body, sign(privateKey, body, now + 60), { fetcher: fetcher as unknown as typeof fetch, now: t + 60_000 })).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe(FAL_JWKS_URL);
  });

  it("refetches once after a failed check with old keys, so a rotated key is picked up", async () => {
    const old = keypair();
    const rotated = keypair();
    const fetcher = vi.fn().mockResolvedValueOnce(jwksResponse([old.jwk])).mockResolvedValueOnce(jwksResponse([rotated.jwk]));
    const t = now * 1000;
    await verifyFalSignature(body, sign(old.privateKey, body, now), { fetcher, now: t });
    const later = now + 600;
    expect(await verifyFalSignature(body, sign(rotated.privateKey, body, later), { fetcher, now: later * 1000 })).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("does not refetch for every forged request", async () => {
    const real = keypair();
    const fetcher = vi.fn(async () => jwksResponse([real.jwk]));
    const t = now * 1000;
    expect((await verifyFalSignature(body, sign(keypair().privateKey, body, now), { fetcher, now: t })).ok).toBe(false);
    expect((await verifyFalSignature(body, sign(keypair().privateKey, body, now), { fetcher, now: t + 1000 })).ok).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("throws when the keys cannot be loaded, so the route can answer 503 and fal retries", async () => {
    const fetcher = vi.fn(async () => new Response("down", { status: 502 }));
    const { privateKey } = keypair();
    await expect(verifyFalSignature(body, sign(privateKey, body, now), { fetcher, now: now * 1000 })).rejects.toThrow(/502/);
  });

  it("answers missing headers without fetching", async () => {
    const fetcher = vi.fn();
    expect(await verifyFalSignature(body, { requestId: null, userId: null, timestamp: null, signature: null }, { fetcher })).toEqual({ ok: false, reason: "missing_headers" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
