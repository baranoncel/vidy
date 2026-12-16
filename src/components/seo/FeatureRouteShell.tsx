import type { ReactNode } from "react";
import { JsonLd } from "@/components/seo/JsonLd";
import { FaqSection } from "@/components/seo/FaqSection";
import { breadcrumbLd, faqLd, type FeatureSeo } from "@/lib/seo";

/**
 * Route-level SEO wrapper for the client-rendered tool pages. The tool stays
 * full-width and unchanged. Around it we add:
 * - a visible title + description, only for pages that have no <h1> of their own
 * - a visible FAQ, plus matching FAQPage and BreadcrumbList JSON-LD
 */
export function FeatureRouteShell({
  seo,
  showHeader,
  children,
}: {
  seo: FeatureSeo;
  showHeader: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <JsonLd
        id={`breadcrumb-${seo.path}`}
        data={breadcrumbLd([
          { name: "Home", path: "/" },
          { name: seo.title, path: seo.path },
        ])}
      />
      {seo.faq.length > 0 && <JsonLd id={`faq-${seo.path}`} data={faqLd(seo.faq)} />}
      {showHeader && (
        <header className="mx-auto max-w-5xl pt-10 pb-2 pl-20 pr-6 text-center sm:px-6">
          <h1 className="text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">{seo.title}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-gray-600">{seo.description}</p>
        </header>
      )}
      {children}
      <FaqSection items={seo.faq} />
    </>
  );
}
