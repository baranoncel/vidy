import crypto from "node:crypto";

/**
 * fal signs every webhook with ED25519 (fal.ai/docs/model-apis/model-endpoints/webhooks,
 * checked 2026-12-17). The signed message is, joined by newlines: the request
 * id, the user id, the timestamp (Unix seconds) and the hex SHA-256 of the raw
 * body. The signature header is hex. Any key of fal's JWKS may have signed it.
 */
export const FAL_JWKS_URL = "https://rest.fal.ai/.well-known/jwks.json";
/** fal's advice: reject timestamps more than five minutes off, against replays. */
export const FAL_TIMESTAMP_TOLERANCE_S = 300;
/** fal says the keys can change and must be refreshed at least daily. */
const JWKS_TTL_MS = 12 * 60 * 60 * 1000;
/** After a failed check, fetch the keys again (a rotation) at most this often. */
const JWKS_RETRY_MS = 5 * 60 * 1000;
const JWKS_FETCH_TIMEOUT_MS = 5000;

/** DER prefix of an SPKI ED25519 public key; the 32 raw key bytes follow. */
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

export interface FalSignatureHeaders {
  requestId: string | null;
  userId: string | null;
  timestamp: string | null;
  signature: string | null;
}

export function readFalSignatureHeaders(headers: Headers): FalSignatureHeaders {
  return {
    requestId: headers.get("x-fal-webhook-request-id"),
    userId: headers.get("x-fal-webhook-user-id"),
    timestamp: headers.get("x-fal-webhook-timestamp"),
    signature: headers.get("x-fal-webhook-signature"),
  };
}

export function hasFalSignatureHeaders(h: FalSignatureHeaders): boolean {
  return !!(h.requestId && h.userId && h.timestamp && h.signature);
}

/** A JWKS entry's `x` (base64url, padded or not) as a node public key, or null if it is not an ED25519 key. */
export function publicKeyFromJwk(jwk: { kty?: unknown; crv?: unknown; x?: unknown }): crypto.KeyObject | null {
  if (jwk.kty !== "OKP" || jwk.crv !== "Ed25519" || typeof jwk.x !== "string") return null;
  const raw = Buffer.from(jwk.x.replace(/=+$/, ""), "base64url");
  if (raw.length !== 32) return null;
  return crypto.createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, raw]), format: "der", type: "spki" });
}

export type SignatureCheck = { ok: true } | { ok: false; reason: "missing_headers" | "stale_timestamp" | "bad_signature" };

/** Checks one webhook against a set of public keys. Pure: the caller supplies the keys and the clock. */
export function checkFalSignature(rawBody: Buffer, h: FalSignatureHeaders, keys: crypto.KeyObject[], nowS = Math.floor(Date.now() / 1000)): SignatureCheck {
  if (!hasFalSignatureHeaders(h)) return { ok: false, reason: "missing_headers" };
  const ts = Number(h.timestamp);
  if (!Number.isFinite(ts) || Math.abs(nowS - ts) > FAL_TIMESTAMP_TOLERANCE_S) return { ok: false, reason: "stale_timestamp" };
  if (!/^[0-9a-f]+$/i.test(h.signature!) || h.signature!.length !== 128) return { ok: false, reason: "bad_signature" };
  const bodyHash = crypto.createHash("sha256").update(rawBody).digest("hex");
  const message = Buffer.from([h.requestId, h.userId, h.timestamp, bodyHash].join("\n"), "utf8");
  const signature = Buffer.from(h.signature!, "hex");
  for (const key of keys) {
    try {
      if (crypto.verify(null, message, key, signature)) return { ok: true };
    } catch {
      // A malformed key: try the next one.
    }
  }
  return { ok: false, reason: "bad_signature" };
}

type Cache = { keys: crypto.KeyObject[]; fetchedAt: number };
let cache: Cache | null = null;

async function fetchJwks(fetcher: typeof fetch): Promise<crypto.KeyObject[]> {
  const res = await fetcher(FAL_JWKS_URL, { signal: AbortSignal.timeout(JWKS_FETCH_TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) throw new Error(`fal JWKS answered ${res.status}`);
  const body = (await res.json()) as { keys?: unknown };
  const keys = (Array.isArray(body.keys) ? body.keys : []).map((k) => publicKeyFromJwk((k ?? {}) as Record<string, unknown>)).filter((k): k is crypto.KeyObject => !!k);
  if (!keys.length) throw new Error("fal JWKS has no ED25519 keys");
  return keys;
}

/**
 * Verifies a fal webhook with fal's published keys, cached for 12 hours. A
 * failed check with keys older than five minutes fetches them once more, so a
 * key rotation does not reject real webhooks. Throws only if the keys cannot be fetched.
 */
export async function verifyFalSignature(rawBody: Buffer, h: FalSignatureHeaders, opts: { fetcher?: typeof fetch; now?: number } = {}): Promise<SignatureCheck> {
  const now = opts.now ?? Date.now();
  const fetcher = opts.fetcher ?? fetch;
  if (!hasFalSignatureHeaders(h)) return { ok: false, reason: "missing_headers" };
  if (!cache || now - cache.fetchedAt > JWKS_TTL_MS) cache = { keys: await fetchJwks(fetcher), fetchedAt: now };
  const nowS = Math.floor(now / 1000);
  const first = checkFalSignature(rawBody, h, cache.keys, nowS);
  if (first.ok || first.reason !== "bad_signature" || now - cache.fetchedAt < JWKS_RETRY_MS) return first;
  cache = { keys: await fetchJwks(fetcher), fetchedAt: now };
  return checkFalSignature(rawBody, h, cache.keys, nowS);
}

/** Test hook: forget the cached keys. */
export function resetFalJwksCache(): void {
  cache = null;
}
