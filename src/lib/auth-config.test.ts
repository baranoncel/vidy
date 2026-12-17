import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("better-auth", () => ({ betterAuth: (options: unknown) => ({ options }) }));
vi.mock("better-auth/adapters/prisma", () => ({ prismaAdapter: () => ({}) }));
vi.mock("./db", () => ({ prisma: {} }));
vi.mock("./account-deletion", () => ({ cleanUpDeletedAccount: vi.fn() }));
const grantSignupBonusIfVerified = vi.fn(async () => null);
vi.mock("./coins", () => ({ grantSignupBonusIfVerified, SIGNUP_BONUS_COINS: 500 }));
const sendEmail = vi.fn(async () => {});
vi.mock("./email", () => ({ emailConfigured: () => false, sendEmail, verificationEmail: () => ({ subject: "s", text: "t", html: "h" }) }));
vi.mock("./logger", () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

type Hooks = { user: { create: { after: (u: object) => Promise<void> }; update: { after: (u: object) => Promise<void> } } };
const { auth } = (await import("./auth")) as unknown as {
  auth: { options: { emailAndPassword: { requireEmailVerification: boolean }; emailVerification: { sendOnSignUp: boolean; sendVerificationEmail: (d: object) => Promise<void> }; databaseHooks: Hooks } };
};

describe("auth email verification wiring (M6)", () => {
  it("does not block sign-in on verification and sends no mail while Resend is unconfigured", () => {
    expect(auth.options.emailAndPassword.requireEmailVerification).toBe(false);
    expect(auth.options.emailVerification.sendOnSignUp).toBe(false);
  });

  it("routes both new and updated users through the verified-only bonus", async () => {
    await auth.options.databaseHooks.user.create.after({ id: "u1", emailVerified: false });
    await auth.options.databaseHooks.user.update.after({ id: "u1", emailVerified: true });
    expect(grantSignupBonusIfVerified.mock.calls).toEqual([[{ id: "u1", emailVerified: false }], [{ id: "u1", emailVerified: true }]]);
  });

  it("a failed verification email does not fail the sign-up", async () => {
    sendEmail.mockRejectedValueOnce(new Error("resend down"));
    await expect(auth.options.emailVerification.sendVerificationEmail({ user: { id: "u1", email: "a@b.co", name: "A" }, url: "https://x/verify", token: "t" })).resolves.toBeUndefined();
  });
});
