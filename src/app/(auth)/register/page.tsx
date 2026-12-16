import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/auth/AuthForm";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/register",
  title: "Create your free account",
  description: "Create a free Vidy account: the full online video editor with 720p exports and 500 coins for AI tools.",
  indexable: false,
});

export default function Page() {
  return (
    // useSearchParams needs a Suspense boundary; the fallback keeps the page from rendering empty HTML.
    <Suspense fallback={<h1 className="text-3xl font-semibold tracking-tight">Create your free account</h1>}>
      <AuthForm mode="register" googleEnabled={!!process.env.GOOGLE_CLIENT_ID} />
    </Suspense>
  );
}
