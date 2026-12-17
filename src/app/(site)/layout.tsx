import { SiteFooter } from "@/site/SiteFooter";
import { SiteHeader } from "@/site/SiteHeader";
import { PromoBanner } from "@/site/PromoBanner";
import { LAUNCH_DISCOUNT_PERCENT, PLANS, formatPrice } from "@/lib/plans";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-ink focus:px-4 focus:py-2 focus:text-ink-inverse">
        Skip to content
      </a>
      <PromoBanner discount={LAUNCH_DISCOUNT_PERCENT} fromPrice={formatPrice(PLANS.starter.priceUsdCents)} fromRegular={formatPrice(PLANS.starter.regularPriceUsdCents ?? 0)} action="link" />
      <SiteHeader />
      <main id="main" data-lightbox-group>{children}</main>
      <SiteFooter />
    </>
  );
}
