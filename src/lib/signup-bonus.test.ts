import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const ledger: { userId: string; reason: string; delta: number }[] = [];
const tx = {
  $queryRaw: vi.fn(async () => []),
  coinLedger: {
    findFirst: async ({ where }: { where: { userId: string; reason: string } }) => ledger.find((l) => l.userId === where.userId && l.reason === where.reason) ?? null,
    create: async ({ data }: { data: (typeof ledger)[number] }) => (ledger.push(data), data),
  },
};
vi.mock("./db", () => ({ prisma: { ...tx, $transaction: async <T,>(fn: (t: typeof tx) => Promise<T>) => fn(tx) } }));

const { grantSignupBonusIfVerified, SIGNUP_BONUS_COINS } = await import("./coins");

describe("signup credits wait for a verified email (M6)", () => {
  beforeEach(() => void ledger.splice(0));

  it("grants nothing to an unverified email signup", async () => {
    expect(await grantSignupBonusIfVerified({ id: "u1", emailVerified: false })).toBeNull();
    expect(ledger).toHaveLength(0);
  });

  it("grants once when the email is verified (Google at creation, or the link later)", async () => {
    await grantSignupBonusIfVerified({ id: "u1", emailVerified: true });
    await grantSignupBonusIfVerified({ id: "u1", emailVerified: true });
    expect(ledger).toEqual([expect.objectContaining({ userId: "u1", reason: "signup", delta: SIGNUP_BONUS_COINS })]);
  });

  it("takes the user's ledger lock before checking, so two hooks at once grant once", async () => {
    await grantSignupBonusIfVerified({ id: "u2", emailVerified: true });
    expect(tx.$queryRaw).toHaveBeenCalled();
  });
});

describe("verification email", async () => {
  const { verificationEmail } = await import("./email");
  it("carries the link and escapes the name in HTML", () => {
    const m = verificationEmail("<b>Ann</b>", "https://www.vidy.ai/api/auth/verify-email?token=t&callbackURL=%2Fapp", 500);
    expect(m.text).toContain("https://www.vidy.ai/api/auth/verify-email?token=t&callbackURL=%2Fapp");
    expect(m.html).toContain("&lt;b&gt;Ann&lt;/b&gt;");
    expect(m.html).toContain("token=t&amp;callbackURL");
    expect(m.text).toMatch(/500 free computational credits/);
  });
});
