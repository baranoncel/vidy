/**
 * Google OAuth access tokens from a service account key, with node:crypto
 * only: a signed JWT is exchanged at Google's token endpoint (the
 * "JWT bearer" grant). Used to start Cloud Run render jobs.
 */
import { createSign } from "node:crypto";
import { z } from "zod";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
export const CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";

const KeySchema = z.object({
  type: z.literal("service_account"),
  project_id: z.string().min(1),
  private_key: z.string().includes("PRIVATE KEY"),
  client_email: z.string().email(),
  token_uri: z.string().url().optional(),
});
export type ServiceAccountKey = z.infer<typeof KeySchema>;

/** Reads the key from an env value holding the JSON, as is or base64-encoded. */
export function parseServiceAccountKey(raw: string): ServiceAccountKey {
  const text = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("The service account key is not valid JSON.");
  }
  const parsed = KeySchema.safeParse(json);
  if (!parsed.success) throw new Error("The service account key is missing fields.");
  return parsed.data;
}

const b64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

/** A JWT assertion for the token endpoint, valid for one hour from `nowSec`. */
export function buildAssertion(key: ServiceAccountKey, nowSec: number, scope = CLOUD_PLATFORM_SCOPE): string {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: key.client_email, scope, aud: key.token_uri ?? TOKEN_URL, iat: nowSec, exp: nowSec + 3600 }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  return `${header}.${claims}.${b64url(signer.sign(key.private_key))}`;
}

let cached: { token: string; expiresAt: number; email: string } | null = null;

export async function getAccessToken(key: ServiceAccountKey): Promise<string> {
  const now = Date.now();
  if (cached && cached.email === key.client_email && cached.expiresAt - 60_000 > now) return cached.token;
  const res = await fetch(key.token_uri ?? TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: buildAssertion(key, Math.floor(now / 1000)) }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) throw new Error(`Google token request failed (${res.status} ${body.error ?? ""})`.trim());
  cached = { token: body.access_token, expiresAt: now + (body.expires_in ?? 3600) * 1000, email: key.client_email };
  return body.access_token;
}
