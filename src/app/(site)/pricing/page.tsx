import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { coinExamples, topUpBundles } from "@/lib/coin-examples";
import { PLAN_ORDER, PLANS, formatPrice, type Plan } from "@/lib/plans";
import { STATIC_PAGES } from "@/lib/public-pages";
import { pageMetadata, softwareApplicationLd } from "@/lib/seo";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { FaqList } from "@/site/FaqList";
import { CheckoutButton } from "@/site/pricing/CheckoutButton";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";

const PAGE = STATIC_PAGES.find((p) => p.path === "/pricing")!;
export const metadata: Metadata = pageMetadata(PAGE);
export const revalidate = 3600;

const coins = (n: number) => n.toLocaleString("en-US");

/* Only what works today. Editor limits from PLANS join this table when the editor ships. */
const ROWS: { label: string; value: (p: Plan) => string | boolean }[] = [
  { label: "Computational credits every month", value: (p) => (p.monthlyCoins ? coins(p.monthlyCoins) : "500 to start") },
  { label: "Buy extra computational credits", value: (p) => p.topUps },
  { label: "Every AI tool and model", value: () => true },
  { label: "Templates", value: () => true },
  { label: "Price shown before every run", value: () => true },
  { label: "Failed runs refunded", value: () => true },
  { label: "No Vidy watermark on AI results", value: () => true },
];

const FAQ = [
  { q: "Can I use Vidy for free?", a: "Yes. You get 500 computational credits when you sign up, enough to try the AI tools, and every model is available on the Free plan." },
  { q: "What is the difference between a plan and computational credits?", a: "Computational credits pay for AI work such as generating video and images, editing images and transcribing, on every plan. A paid plan adds a monthly allowance of computational credits and lets you buy top-ups." },
  { q: "What happens to unused computational credits?", a: "Computational credits you receive stay in your balance. Monthly plan computational credits are added at the start of each billing period." },
  { q: "Do failed AI runs cost computational credits?", a: "No. If a generation fails or returns nothing, the computational credits for that run are refunded to your balance automatically." },
  { q: "Can I cancel any time?", a: "Yes. Cancel from the billing page in your account and your plan stays active until the end of the period you paid for. Computational credits you already received stay in your balance." },
  { q: "Who can buy extra computational credits?", a: "Top-ups are available on any paid plan, for when you need more AI work in a month than your plan includes." },
];

function PlanCard({ plan, featured }: { plan: Plan; featured: boolean }) {
  return (
    <article
      className={
        featured
          ? "surface-editor relative grid content-start gap-6 rounded-feature bg-paper p-7 text-ink shadow-3 ring-1 ring-signal/50"
          : "grid content-start gap-6 rounded-feature border border-line bg-surface p-7 shadow-1"
      }
    >
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{plan.name}</h2>
          {featured ? <Badge tone="signal">Recommended</Badge> : null}
        </div>
        <p className="flex items-baseline gap-1">
          <span className="text-5xl font-semibold tracking-[-0.04em]">{formatPrice(plan.priceUsdCents)}</span>
          {plan.priceUsdCents > 0 ? <span className="text-ink-3">/ month</span> : null}
        </p>
        <p className="min-h-[3em] text-sm leading-relaxed text-ink-2">{plan.summary}</p>
      </div>
      {plan.stripeSku ? (
        <CheckoutButton sku={plan.stripeSku} label={`Choose ${plan.name}`} variant={featured ? "signal" : "primary"} size="lg" className="w-full" />
      ) : (
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link href="/register">Start free</Link>
        </Button>
      )}
      <ul className="grid gap-2.5 text-sm">
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />{plan.monthlyCoins ? `${coins(plan.monthlyCoins)} computational credits a month` : "500 computational credits when you sign up"}</li>
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />Every AI tool and model</li>
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />{plan.topUps ? "Top-ups when you need more" : "Price shown before every run"}</li>
      </ul>
    </article>
  );
}

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check className="mx-auto size-4 text-success" aria-label="Included" />;
  if (value === false) return <Minus className="mx-auto size-4 text-ink-3" aria-label="Not included" />;
  return <span>{value}</span>;
}

export default async function PricingPage() {
  const [examples, topUps] = await Promise.all([coinExamples(), topUpBundles()]);
  const offers = PLAN_ORDER.map((id) => ({ name: PLANS[id].name, priceUsd: PLANS[id].priceUsdCents / 100 }));

  return (
    <>
      <JsonLd id="pricing-software" data={softwareApplicationLd(offers)} />
      <section className="page grid gap-6 pb-14 pt-12">
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Pricing", path: "/pricing" }]} />
        <h1 className="h1 max-w-[16ch]">
          Simple plans. <span className="accent-serif">Fair</span> AI pricing.
        </h1>
        <p className="lead max-w-[56ch]">
          Computational credits pay for AI work, and every run shows its price before it starts. Plans add a monthly allowance of computational credits at a better rate than top-ups.
        </p>
      </section>

      <section aria-label="Plans" className="page grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PLAN_ORDER.map((id) => (
          <PlanCard key={id} plan={PLANS[id]} featured={id === "creator"} />
        ))}
      </section>

      <section aria-labelledby="compare-heading" className="page pt-[var(--space-section)]">
        <h2 id="compare-heading" className="h2 mb-8">
          Compare plans
        </h2>
        <div className="overflow-x-auto rounded-feature border border-line bg-surface">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="p-4 text-left font-medium text-ink-3">
                  Feature
                </th>
                {PLAN_ORDER.map((id) => (
                  <th key={id} scope="col" className="p-4 text-center font-semibold">
                    {PLANS[id].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.label} className="border-b border-line last:border-0">
                  <th scope="row" className="p-4 text-left font-normal text-ink-2">
                    {r.label}
                  </th>
                  {PLAN_ORDER.map((id) => (
                    <td key={id} className="tabular p-4 text-center">
                      <Cell value={r.value(PLANS[id])} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="credits-heading" className="page grid gap-10 pt-[var(--space-section)] lg:grid-cols-[1fr_1.4fr]">
        <div className="grid content-start gap-4">
          <h2 id="credits-heading" className="h2">
            What computational credits buy
          </h2>
          <p className="leading-relaxed text-ink-2">
            One computational credit is worth $0.001. Prices follow what each AI model actually costs to run, so a short image costs a few
            computational credits and a long video costs more. These examples use today&apos;s prices.
          </p>
        </div>
        <div className="grid gap-6">
          {examples.length ? (
            <dl className="divide-y divide-line rounded-feature border border-line bg-surface">
              {examples.map((e) => (
                <div key={e.label} className="flex items-baseline justify-between gap-6 px-5 py-4">
                  <dt className="text-ink-2">{e.label}</dt>
                  <dd className="tabular whitespace-nowrap font-medium">{coins(e.coins)} computational credits</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {topUps.length ? (
            <div className="grid gap-3">
              <h3 className="font-semibold">Top-ups for paid plans</h3>
              <ul className="grid gap-2 sm:grid-cols-3">
                {topUps.map((t) => (
                  <li key={t.sku} className="grid gap-1 rounded-panel border border-line bg-surface p-4">
                    <span className="tabular text-lg font-semibold">{coins(t.coinAmount)} computational credits</span>
                    <span className="text-sm text-ink-3">{formatPrice(t.priceUsdCents)} once</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </section>

      <FaqList id="pricing" items={FAQ} heading="Pricing questions" />
    </>
  );
}
