import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./db";
import { grantSignupBonusIfVerified, SIGNUP_BONUS_COINS } from "./coins";
import { emailConfigured, sendEmail, verificationEmail } from "./email";
import { log } from "./logger";
import { cleanUpDeletedAccount } from "./account-deletion";

const getBaseURL = () => {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL;
  return `http://localhost:${process.env.PORT || 3000}`;
};

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL: getBaseURL(),
  secret: process.env.BETTER_AUTH_SECRET || "dev-secret-change-me",
  emailAndPassword: {
    enabled: true,
    // Sign-in does not wait for verification (the sender may be unset); the
    // welcome credits do: see databaseHooks below.
    requireEmailVerification: false,
  },
  emailVerification: {
    // Sent only when Resend is configured (RESEND_API_KEY and EMAIL_FROM).
    sendOnSignUp: emailConfigured(),
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      // Logged, not thrown: a mail outage must not fail the sign-up; the user can ask for the link again.
      await sendEmail(user.email, verificationEmail(user.name, url, SIGNUP_BONUS_COINS)).catch((err: unknown) =>
        log.error("verification email failed", { userId: user.id, err: String(err) }),
      );
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      mapProfileToUser: (profile) => ({
        email: profile.email,
        name: profile.name,
        image: profile.picture,
        emailVerified: profile.email_verified || false,
      }),
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "credential"],
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      // Before the rows go: stop billing and remove the user's files. A failure here stops the deletion.
      beforeDelete: async (user) => {
        await cleanUpDeletedAccount(user.id);
      },
    },
    additionalFields: {
      plan: { type: "string", defaultValue: "free", required: false },
      stripeCustomerId: { type: "string", required: false },
      shareOptIn: { type: "boolean", defaultValue: false, required: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  trustedOrigins: [
    "http://localhost:3000",
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  ],
  advanced: {
    cookiePrefix: "vidy",
    database: { generateId: () => crypto.randomUUID() },
  },
  databaseHooks: {
    user: {
      // The 500-credit welcome bonus goes to verified emails only (idempotent):
      // Google sign-ups are verified at creation, email sign-ups when the link
      // is opened or a Google account with the same address is linked.
      create: {
        after: async (user) => {
          await grantSignupBonusIfVerified(user).catch((err: unknown) => log.error("signup bonus failed", { userId: user.id, err: String(err) }));
        },
      },
      update: {
        after: async (user) => {
          await grantSignupBonusIfVerified(user).catch((err: unknown) => log.error("signup bonus failed", { userId: user.id, err: String(err) }));
        },
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;

export async function requireSession(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session?.user) {
    throw new Response("Unauthorized", { status: 401 });
  }
  return session;
}
