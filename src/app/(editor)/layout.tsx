import type { Metadata } from "next";
import { AuthGateProvider } from "@/auth/AuthGate";
import { getServerUser } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The full-screen editor: no app chrome, the same in-place sign-in as the rest of the app. */
export default async function EditorLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerUser();
  return (
    <AuthGateProvider signedIn={!!user} googleEnabled={!!process.env.GOOGLE_CLIENT_ID}>
      {children}
    </AuthGateProvider>
  );
}
