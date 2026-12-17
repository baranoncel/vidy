import crypto from "node:crypto";

/**
 * Whether a request carries Vercel Cron's `Authorization: Bearer <CRON_SECRET>`.
 * No secret configured means no request is authorized.
 */
export function cronAuthorized(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || !authorization) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(authorization);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
