import type { Metadata } from "next";
import Link from "next/link";
import { Check, CreditCard, Eye, Minus, RotateCcw, ShieldCheck } from "lucide-react";
import { PublicAuthGate } from "@/auth/PublicAuthGate";
import { JsonLd } from "@/components/seo/JsonLd";
import { coinExamples, topUpBundles, type CoinExample } from "@/lib/coin-examples";
import { PLAN_ORDER, PLANS, formatPrice, type Plan } from "@/lib/plans";
import { bestTopUpCentsPerCredit, jobsFor, planSavingsPercent, roundDownFriendly } from "@/lib/pricing-math";
import { STATIC_PAGES } from "@/lib/public-pages";
import { pageMetadata, softwareApplicationLd } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { Breadcrumbs } from "@/site/Breadcrumbs";
import { FaqList } from "@/site/FaqList";
import { CheckoutButton } from "@/site/pricing/CheckoutButton";
import { StickyPlanBar } from "@/site/pricing/StickyPlanBar";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";

const PAGE = STATIC_PAGES.find((p) => p.path === "/pricing")!;
export const metadata: Metadata = pageMetadata(PAGE);
export const revalidate = 3600;

const FEATURED = "creator";
const SIGNUP_CREDITS = 500;
const coins = (n: number) => n.toLocaleString("en-US");

/* Only what works today. Editor limits from PLANS join this table when they are enforced. */
const ROWS: { label: string; value: (p: Plan) => string | boolean }[] = [
  { label: "Computational credits", value: (p) => (p.monthlyCoins ? `${coins(p.monthlyCoins)} a month` : `${SIGNUP_CREDITS} to start`) },
  { label: "Buy extra computational credits", value: (p) => p.topUps },
  { label: "Every AI model: Kling, Veo, Seedance, FLUX and more", value: () => true },
  { label: "AI video agent and editor", value: () => true },
  { label: "Free tools and templates", value: () => true },
  { label: "Price shown before every run", value: () => true },
  { label: "Failed runs refunded automatically", value: () => true },
  { label: "No Vidy watermark on AI results", value: () => true },
];

const PROMISES = [
  { icon: Eye, title: "See the price first", text: "Every run shows its cost in computational credits before it starts." },
  { icon: RotateCcw, title: "Failed runs refunded", text: "If a generation fails or returns nothing, its credits come straight back." },
  { icon: CreditCard, title: "Cancel any time", text: "Your plan runs to the end of the period, and credits you have stay yours." },
  { icon: ShieldCheck, title: "Secure checkout", text: "Payments run through Stripe. Vidy never sees your card number." },
];

const FAQ = [
  { q: "Can I use Vidy for free?", a: `Yes. You get ${SIGNUP_CREDITS} computational credits when you sign up, enough to try the AI tools, and every model is available on the Free plan. No card is needed.` },
  { q: "What is the difference between a plan and computational credits?", a: "Computational credits pay for AI work such as generating video and images, voiceover, music and transcription, on every plan. A paid plan adds a monthly allowance of computational credits at a lower price per credit than top-ups, and lets you buy top-ups when you need more." },
  { q: "Which plan should I pick?", a: "Pick the plan whose monthly credits cover the work you do in a typical month; the counts on each plan show what they buy at today's prices. If you run out, buy a top-up or move up a plan at any time." },
  { q: "What happens to unused computational credits?", a: "Computational credits you receive stay in your balance. Monthly plan computational credits are added at the start of each billing period." },
  { q: "Do failed AI runs cost computational credits?", a: "No. If a generation fails or returns nothing, the computational credits for that run are refunded to your balance automatically." },
  { q: "Can I cancel any time?", a: "Yes. Cancel from Settings or the billing page in your account and your plan stays active until the end of the period you paid for. Computational credits you already received stay in your balance." },
  { q: "Who can buy extra computational credits?", a: "Top-ups are available on any paid plan, for when you need more AI work in a month than your plan includes." },
];

interface PlanFacts {
  savings: number | null;
  makes: { label: string; count: number }[];
}

/** What a plan's credits buy, each on its own (not added together), at today's prices. */
function planFacts(plan: Plan, examples: CoinExample[], topUpRate: number | null): PlanFacts {
  const credits = plan.monthlyCoins || SIGNUP_CREDITS;
  const price = (id: CoinExample["id"]) => examples.find((e) => e.id === id)?.coins;
  const makes = [
    { label: "AI images", count: jobsFor(credits, price("image")) },
    { label: "5 s clips of 1080p AI video", count: jobsFor(credits, price("video")) },
    { label: "minutes of AI voiceover", count: jobsFor(credits, price("voiceover")) },
  ].flatMap((m) => (m.count ? [{ label: m.label, count: roundDownFriendly(m.count) }] : []));
  return { savings: planSavingsPercent(plan, topUpRate), makes };
}

function PlanCard({ plan, facts, featured }: { plan: Plan; facts: PlanFacts; featured: boolean }) {
  return (
    <article
      id={`plan-${plan.id}`}
      className={cn(
        "relative grid content-start gap-6 rounded-feature p-7 transition-transform duration-300",
        featured ? "surface-editor bg-paper text-ink shadow-3 ring-2 ring-signal/70 xl:-my-4 xl:py-11" : "border border-line bg-surface shadow-1 hover:-translate-y-1",
      )}
    >
      {featured ? <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 -top-px h-px bg-gradient-to-r from-transparent via-signal to-transparent" /> : null}
      <div className="grid gap-3">
        <div className="flex min-h-7 items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{plan.name}</h2>
          {featured ? <Badge tone="signal">Recommended</Badge> : facts.savings ? <span className="text-[12.5px] font-medium text-success">Credits {facts.savings}% cheaper</span> : null}
        </div>
        <p className="flex items-baseline gap-1.5">
          <span className="text-[3.4rem] font-semibold leading-none tracking-[-0.045em]">{formatPrice(plan.priceUsdCents)}</span>
          {plan.priceUsdCents > 0 ? <span className="text-ink-3">/ month</span> : <span className="text-ink-3">forever</span>}
        </p>
        <p className="tabular text-[15px] font-medium">
          {plan.monthlyCoins ? `${coins(plan.monthlyCoins)} computational credits a month` : `${SIGNUP_CREDITS} computational credits to start`}
        </p>
        {featured && facts.savings ? (
          <p className="w-fit rounded-full bg-signal/15 px-2.5 py-1 text-[12.5px] font-medium text-signal-text">Credits {facts.savings}% cheaper than top-ups</p>
        ) : null}
      </div>
      {plan.stripeSku ? (
        <CheckoutButton sku={plan.stripeSku} label={`Get ${plan.name}`} variant={featured ? "signal" : "primary"} size="lg" className="w-full" />
      ) : (
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link href="/register">Start free, no card</Link>
        </Button>
      )}
      {facts.makes.length ? (
        <div className="grid gap-2.5 border-t border-line pt-5">
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-3">{plan.monthlyCoins ? "Each month, enough for about" : "Enough to try about"}</p>
          <ul className="grid gap-1.5">
            {facts.makes.map((m, i) => (
              <li key={m.label} className="flex items-baseline gap-2 text-[14px]">
                {i > 0 ? <span className="w-5 text-[11px] text-ink-3">or</span> : <span className="w-5" />}
                <span className="tabular font-semibold">{coins(m.count)}</span>
                <span className="text-ink-2">{m.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <ul className="grid gap-2.5 text-sm">
        <li className="flex gap-2.5">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          Every AI model and tool
        </li>
        <li className="flex gap-2.5">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          AI video agent and editor
        </li>
        <li className="flex gap-2.5">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          {plan.topUps ? "Top-ups when you need more" : "Price shown before every run"}
        </li>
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
  const topUpRate = bestTopUpCentsPerCredit(topUps);
  const offers = PLAN_ORDER.map((id) => ({ name: PLANS[id].name, priceUsd: PLANS[id].priceUsdCents / 100 }));
  const featured = PLANS[FEATURED];

  return (
    <PublicAuthGate googleEnabled={!!process.env.GOOGLE_CLIENT_ID}>
      <JsonLd id="pricing-software" data={softwareApplicationLd(offers)} />
      <section className="page relative grid gap-6 pb-12 pt-12">
        <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 -z-10 size-[30rem] rounded-full bg-signal/10 blur-[120px]" />
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Pricing", path: "/pricing" }]} />
        <h1 className="h1 max-w-[18ch]">
          Make more video. <span className="accent-serif">Pay</span> for what you make.
        </h1>
        <p className="lead max-w-[58ch]">
          Start free with {SIGNUP_CREDITS} computational credits. A plan gives you a monthly allowance at a lower price per credit, and every run shows its price before it starts.
        </p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px] text-ink-2">
          {["No card to start", "Cancel any time", "Failed runs refunded"].map((t) => (
            <li key={t} className="flex items-center gap-2">
              <Check className="size-4 text-success" aria-hidden="true" /> {t}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Plans" id="plans" className="page grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4 xl:py-4">
        {PLAN_ORDER.map((id) => (
          <PlanCard key={id} plan={PLANS[id]} facts={planFacts(PLANS[id], examples, topUpRate)} featured={id === FEATURED} />
        ))}
      </section>
      <p className="page pt-5 text-[12.5px] text-ink-3">
        Counts use today&apos;s prices for Nano Banana images, Kling 4.0 video and ElevenLabs voiceover, rounded down; each is what the credits buy on their own.
      </p>

      <section aria-label="Our promises" className="page pt-[var(--space-section)]">
        <ul className="grid gap-px overflow-hidden rounded-feature border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((p) => (
            <li key={p.title} className="grid content-start gap-3 bg-surface p-6">
              <p.icon className="size-5 text-signal-text" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold">{p.title}</h2>
              <p className="text-[14px] leading-relaxed text-ink-2">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="compare-heading" className="page pt-[var(--space-section)]">
        <h2 id="compare-heading" className="h2 mb-8">
          Compare plans
        </h2>
        <div className="overflow-x-auto rounded-feature border border-line bg-surface">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="p-4 text-left font-medium text-ink-3">
                  Feature
                </th>
                {PLAN_ORDER.map((id) => (
                  <th key={id} scope="col" className={cn("p-4 text-center font-semibold", id === FEATURED && "bg-signal/[0.07]")}>
                    {PLANS[id].name}
                    <span className="block text-[12px] font-normal text-ink-3">{PLANS[id].priceUsdCents ? `${formatPrice(PLANS[id].priceUsdCents)} / month` : "Free"}</span>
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
                    <td key={id} className={cn("tabular p-4 text-center", id === FEATURED && "bg-signal/[0.07]")}>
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
            One computational credit is worth $0.001. Prices follow what each AI model costs to run, so an image costs a few computational credits and a long video costs more. These are today&apos;s prices.
          </p>
        </div>
        <div className="grid gap-6">
          {examples.length ? (
            <dl className="divide-y divide-line rounded-feature border border-line bg-surface">
              {examples.map((e) => (
                <div key={e.id} className="flex items-baseline justify-between gap-6 px-5 py-4">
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

      <section aria-labelledby="cta-heading" className="page pb-[var(--space-section)]">
        <div className="surface-editor relative grid gap-6 overflow-hidden rounded-feature bg-paper p-8 text-ink sm:p-12 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-signal/20 blur-[100px]" />
          <div className="relative grid gap-3">
            <h2 id="cta-heading" className="display text-[clamp(2rem,1.4rem+2.4vw,3.4rem)] leading-[0.95]">
              Your next video is a sentence away.
            </h2>
            <p className="max-w-[46ch] text-ink-2">Start with {SIGNUP_CREDITS} free computational credits. Upgrade when you need more.</p>
          </div>
          <div className="relative flex flex-wrap gap-3 lg:justify-end">
            <Button asChild variant="outline" size="lg">
              <Link href="/register">Start free</Link>
            </Button>
            {featured.stripeSku ? <CheckoutButton sku={featured.stripeSku} label={`Get ${featured.name}`} variant="signal" size="lg" /> : null}
          </div>
        </div>
      </section>

      {featured.stripeSku ? <StickyPlanBar name={featured.name} price={`${formatPrice(featured.priceUsdCents)} / month`} sku={featured.stripeSku} watch={`plan-${featured.id}`} /> : null}
    </PublicAuthGate>
  );
}
