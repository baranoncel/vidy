import { describe, expect, it } from "vitest";
import { cronAuthorized } from "./cron-auth";

describe("cronAuthorized", () => {
  it("accepts Vercel Cron's bearer header", () => {
    expect(cronAuthorized("Bearer abc123", "abc123")).toBe(true);
  });
  it("rejects a wrong, missing or bare secret", () => {
    expect(cronAuthorized("Bearer abc124", "abc123")).toBe(false);
    expect(cronAuthorized(null, "abc123")).toBe(false);
    expect(cronAuthorized("abc123", "abc123")).toBe(false);
  });
  it("authorizes nothing when CRON_SECRET is unset", () => {
    expect(cronAuthorized("Bearer ", undefined)).toBe(false);
    expect(cronAuthorized("Bearer ", "")).toBe(false);
  });
});
