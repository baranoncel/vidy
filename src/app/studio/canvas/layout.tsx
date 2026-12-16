import type { Metadata } from "next";
import type { ReactNode } from "react";
import { STUDIO_SEO, buildStudioMetadata } from "@/lib/studio-seo";

// Own metadata so the page stops inheriting /studio's canonical.
export const metadata: Metadata = buildStudioMetadata(STUDIO_SEO.canvas);

export default function CanvasLayout({ children }: { children: ReactNode }) {
  return children;
}
