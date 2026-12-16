import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/auth/AuthForm";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/login",
  title: "Sign in",
  description: "Sign in to Vidy to open your video projects, AI tools and coin balance.",
  indexable: false,
});

export default function Page() {
  return (
    // useSearchParams needs a Suspense boundary; the fallback keeps the page from rendering empty HTML.
    <Suspense fallback={<h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>}>
      <AuthForm mode="login" googleEnabled={!!process.env.GOOGLE_CLIENT_ID} />
    </Suspense>
  );
}
