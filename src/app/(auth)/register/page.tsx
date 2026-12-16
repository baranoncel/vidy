import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/auth/AuthForm";
import { safeNext } from "@/auth/safe-next";
import { getServerUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/register",
  title: "Create your free account",
  description: "Create a free Vidy account: the full online video editor with 720p exports and 500 computational credits for AI tools.",
  indexable: false,
});

/** A visitor who is already signed in goes straight on; the real session is checked, not just the cookie. */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getServerUser()) redirect(safeNext((await searchParams).next));
  return (
    // useSearchParams needs a Suspense boundary; the fallback keeps the page from rendering empty HTML.
    <Suspense fallback={<h1 className="text-3xl font-semibold tracking-tight">Create your free account</h1>}>
      <AuthForm mode="register" googleEnabled={!!process.env.GOOGLE_CLIENT_ID} />
    </Suspense>
  );
}
