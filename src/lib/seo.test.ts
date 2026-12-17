import { describe, expect, it } from "vitest";
import { modelPages } from "@/content/models";
import { LAUNCH_DISCOUNT_PERCENT, PLANS, formatPrice } from "./plans";
import { STATIC_PAGES } from "./public-pages";
import { LOGO, SITE, buildMetadata, organizationLd, planOffersLd, socialImageUrl, url } from "./seo";

describe("socialImageUrl", () => {
  it("sends a WebP through the image optimizer so it is served as JPEG", () => {
    const src = "https://cdn.vidy.ai/showcase/flux-perfume-bottle/image.webp";
    expect(socialImageUrl(src)).toBe(url(`/_next/image?url=${encodeURIComponent(src)}&w=1200&q=75`));
  });

  it("leaves JPEG posters and generated images as they are", () => {
    expect(socialImageUrl("https://cdn.vidy.ai/showcase/kling4-neon-street/poster.jpg")).toBe("https://cdn.vidy.ai/showcase/kling4-neon-street/poster.jpg");
    expect(socialImageUrl("/opengraph-image")).toBe(url("/opengraph-image"));
  });

  it("is used for og:image and twitter:image", () => {
    const meta = buildMetadata({ path: "/x", title: "X", description: "Y", ogImage: "https://cdn.vidy.ai/a/image.webp", faq: [] });
    const og = meta.openGraph?.images as { url: string }[];
    expect(og[0].url).toContain("/_next/image?url=");
    expect(meta.twitter?.images).toEqual([og[0].url]);
  });
});

describe("structured data", () => {
  it("gives the organization a square PNG logo of at least 112 px", () => {
    const logo = organizationLd().logo;
    expect(logo.url).toBe(url("/logo.png"));
    expect(LOGO.size).toBeGreaterThanOrEqual(112);
  });

  it("lists every plan at its real price, with no rating", () => {
    const offers = planOffersLd();
    expect(offers.map((o) => o.price)).toEqual(Object.values(PLANS).map((p) => (p.priceUsdCents / 100).toFixed(2)));
    expect(JSON.stringify(offers)).not.toMatch(/aggregateRating|ratingValue/);
  });
});

describe("copy that names models or prices", () => {
  it("names only models the site offers in the site description", () => {
    const named = SITE.description.match(/ with (.+?)\. /)?.[1].split(/, | and /) ?? [];
    const labels = modelPages().map((m) => m.label);
    expect(named.length).toBeGreaterThan(0);
    for (const name of named) expect(labels.some((l) => l.startsWith(name)), name).toBe(true);
  });

  it("calls the pricing prices launch prices and gives the regular ones", () => {
    const pricing = STATIC_PAGES.find((p) => p.path === "/pricing")!;
    expect(pricing.description).toContain(`Launch prices, ${LAUNCH_DISCOUNT_PERCENT}% off the regular`);
    for (const p of Object.values(PLANS).filter((x) => x.regularPriceUsdCents)) {
      expect(pricing.description).toContain(`${p.name} ${formatPrice(p.priceUsdCents)}`);
      expect(pricing.description).toContain(formatPrice(p.regularPriceUsdCents!));
    }
  });
});
