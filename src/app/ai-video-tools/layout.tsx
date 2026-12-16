import type { Metadata } from "next";
import type { ReactNode } from "react";
import { FeatureRouteShell } from "@/components/seo/FeatureRouteShell";
import { buildMetadata } from "@/lib/seo";
import { FEATURE_SEO } from "@/lib/seo-config";

const seo = FEATURE_SEO["ai-video-tools"];

export const metadata: Metadata = buildMetadata(seo);

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <FeatureRouteShell seo={seo} showHeader={false}>
      {children}
    </FeatureRouteShell>
  );
}
