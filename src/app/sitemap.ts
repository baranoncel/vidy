import type { MetadataRoute } from "next";
import { allPublicPages } from "@/lib/public-pages";
import { url } from "@/lib/seo";

// No lastModified: a request-time timestamp tells crawlers nothing.
export default function sitemap(): MetadataRoute.Sitemap {
  return allPublicPages().map((p) => ({ url: url(p.path), changeFrequency: p.changeFrequency, priority: p.priority }));
}
