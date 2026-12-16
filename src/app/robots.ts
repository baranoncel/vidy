import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

/**
 * One group for every crawler, search and LLM alike. Private pages are not
 * disallowed here: they carry `noindex`, and a crawler has to be able to fetch
 * a page to see its noindex. Only the API is blocked.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
    sitemap: `${SITE.domain.replace(/\/$/, "")}/sitemap.xml`,
  };
}
