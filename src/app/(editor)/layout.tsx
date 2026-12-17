import type { Metadata } from "next";
import { AuthGateProvider } from "@/auth/AuthGate";
import { VerifyEmailBar } from "@/app-shell/VerifyEmailBar";
import { signupBonusPending } from "@/lib/coins";
import { getServerUser } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The full-screen editor: no app chrome, the same in-place sign-in as the rest of the app. */
export default async function EditorLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerUser();
  const bonusPending = user ? await signupBonusPending(user.id) : true;
  return (
    <AuthGateProvider signedIn={!!user} googleEnabled={!!process.env.GOOGLE_CLIENT_ID}>
      {user && bonusPending && !(user as { emailVerified?: boolean }).emailVerified ? (
        <div className="flex h-dvh flex-col">
          <VerifyEmailBar bonusPending />
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </div>
      ) : (
        children
      )}
    </AuthGateProvider>
  );
}
