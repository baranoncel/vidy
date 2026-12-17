import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("signup copy", () => {
  it("matches the amount the server grants", async () => {
    const { SIGNUP_BONUS_COINS } = await import("./coins");
    const { SIGNUP_BONUS_AMOUNT } = await import("./signup-copy");
    expect(SIGNUP_BONUS_AMOUNT).toBe(SIGNUP_BONUS_COINS);
  });
});
