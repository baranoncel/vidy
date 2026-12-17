import type { Metadata } from "next";
import { PLAN_ORDER, PLANS } from "./plans";

export const SITE = {
  name: "Vidy",
  domain: process.env.NEXT_PUBLIC_APP_URL || "https://www.vidy.ai",
  title: "Vidy: AI Video Generator with Kling 4.0, Seedance 2.5 and More",
  description:
    "Make AI videos and images from a prompt with Kling 4.0, Seedance 2.5, MiniMax H3, Grok Imagine and FLUX 3.1. See the price before you generate.",
  twitter: "@vidyai",
  defaultLocale: "en",
} as const;

export const url = (path: string) => {
  const base = SITE.domain.replace(/\/$/, "");
  return path.startsWith("http") ? path : `${base}${path.startsWith("/") ? path : `/${path}`}`;
};

/** Square PNG of the brand mark, served by src/app/logo.png/route.tsx. */
export const LOGO = { path: "/logo.png", size: 512 } as const;

/**
 * LinkedIn, iMessage and some X clients show no preview for WebP or AVIF. The
 * CDN keeps only WebP for image results, so those go through Next's image
 * optimizer, which re-encodes WebP and AVIF as JPEG for any client that does
 * not ask for WebP (preview crawlers send no Accept header or accept any
 * type; checked on www.vidy.ai 2026-12-17). Width must be one of
 * images.deviceSizes and quality one of images.qualities (default [75]); the
 * host must be in images.remotePatterns (cdn.vidy.ai comes from R2_PUBLIC_URL).
 */
const SOCIAL_IMAGE = { width: 1200, quality: 75 } as const;
const NO_PREVIEW_FORMATS = /\.(webp|avif)$/i;

export function socialImageUrl(src: string): string {
  const pathname = src.startsWith("http") ? new URL(src).pathname : src.split("?")[0];
  if (!NO_PREVIEW_FORMATS.test(pathname)) return url(src);
  return url(`/_next/image?url=${encodeURIComponent(src)}&w=${SOCIAL_IMAGE.width}&q=${SOCIAL_IMAGE.quality}`);
}

export type FeatureSeo = {
  path: string; // "/generate"
  title: string;
  description: string;
  keywords?: string[];
  ogImage?: string; // absolute URL or path under /
  faq: FaqItem[];
  howTo?: HowToStep[];
  /** false for private/internal pages: noindex and left out of the sitemap. Default true. */
  indexable?: boolean;
};

export type FaqItem = { q: string; a: string };
export type HowToStep = { name: string; text: string };

/**
 * Build a Next.js Metadata object for a feature page. Merges defaults +
 * per-feature overrides + canonical + OpenGraph + Twitter card.
 */
export function buildMetadata(feature: FeatureSeo): Metadata {
  const canonical = url(feature.path);
  // Root src/app/opengraph-image.tsx is the shared fallback until pages get their own.
  const ogImage = socialImageUrl(feature.ogImage ?? "/opengraph-image");
  const indexable = feature.indexable !== false;
  // The homepage title already leads with the brand; other pages get "… | Vidy".
  const titleFull = feature.path === "/" ? feature.title : `${feature.title} | ${SITE.name}`;
  return {
    metadataBase: new URL(SITE.domain),
    title: { absolute: titleFull },
    description: feature.description,
    keywords: feature.keywords,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      siteName: SITE.name,
      title: titleFull,
      description: feature.description,
      // Only the generated fallback is known to be 1200x630; a page's own image declares no size rather than a wrong one.
      images: [feature.ogImage ? { url: ogImage, alt: feature.title } : { url: ogImage, width: 1200, height: 630, alt: feature.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: titleFull,
      description: feature.description,
      images: [ogImage],
      site: SITE.twitter,
    },
    robots: indexable
      ? {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
        }
      : { index: false, follow: true },
  };
}

/** Metadata for any public page described by path, title and description. */
export function pageMetadata(page: { path: string; title: string; description: string; indexable?: boolean; ogImage?: string }): Metadata {
  return buildMetadata({ ...page, faq: [] });
}

/* ---------- JSON-LD helpers ---------- */

export function softwareApplicationLd(offers: { name: string; priceUsd: number }[] = []) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE.name,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web browser",
    url: SITE.domain,
    description: SITE.description,
    ...(offers.length
      ? {
          offers: offers.map((o) => ({
            "@type": "Offer",
            name: o.name,
            price: o.priceUsd.toFixed(2),
            priceCurrency: "USD",
          })),
        }
      : {}),
  };
}

export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.name,
    url: SITE.domain,
  };
}

export function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: SITE.domain,
    logo: { "@type": "ImageObject", url: url(LOGO.path), width: LOGO.size, height: LOGO.size },
    sameAs: ["https://twitter.com/vidyai"],
  };
}

/**
 * The plans as schema.org offers, for pages whose tool or model costs
 * computational credits. Prices come from PLANS; nothing else is claimed.
 */
export function planOffersLd() {
  return PLAN_ORDER.map((id) => {
    const p = PLANS[id];
    return {
      "@type": "Offer",
      name: `${p.name} plan`,
      price: (p.priceUsdCents / 100).toFixed(2),
      priceCurrency: "USD",
      description: p.summary,
      url: url("/pricing"),
    };
  });
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: url(it.path),
    })),
  };
}

export function faqLd(faq: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function howToLd(name: string, description: string, steps: HowToStep[]) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    description,
    step: steps.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.name,
      text: s.text,
    })),
  };
}

/** Inline-script JSON-LD; embed via <Script type="application/ld+json"> or a server-side script tag. */
export function jsonLd(obj: object): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}
