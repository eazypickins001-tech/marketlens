import type { Metadata } from 'next';
import Link from 'next/link';

import { PRODUCTS, PRODUCT_PLANS, TIER_ORDER, type ProductId } from '@/lib/products';
import { readSession } from '@/lib/session';

export const metadata: Metadata = {
  title: 'MarketLens: competitive intelligence for e-commerce',
  description:
    'What your market ranks for, what it charges, and what changed this week. One weekly brief from your prices and your search rankings.',
  openGraph: {
    title: 'MarketLens',
    description:
      'Competitive intelligence for e-commerce: what your market ranks for, what it charges, and what changed this week.',
    type: 'website',
  },
};

const STEPS = [
  {
    n: '1',
    title: 'Connect',
    body: 'Paste your product catalogue and the competitor pages you watch. No scripts to install.',
  },
  {
    n: '2',
    title: 'Match',
    body: 'We pair your products and keywords with theirs. Anything uncertain waits for your one click.',
  },
  {
    n: '3',
    title: 'Measure',
    body: 'Prices and rankings are read on a schedule, and every change is stored with its evidence.',
  },
  {
    n: '4',
    title: 'Decide',
    body: 'Monday morning: what moved, why it matters, and the three things worth doing this week.',
  },
];

const BRIEF = [
  'Every price change, with the old price, the new price and the page it came from',
  'Rank movements for the terms you care about, and the terms you are missing',
  'Content gaps: pages competitors rank with that you do not have',
  'One strategy memo, written from the numbers above, never invented',
];

function savings(product: ProductId, tier: (typeof TIER_ORDER)[number]): number {
  if (product !== 'bundle') return 0;
  const separate =
    PRODUCT_PLANS.pricelens[tier].priceUsd + PRODUCT_PLANS.ranklens[tier].priceUsd;
  return Math.round(((separate - PRODUCT_PLANS.bundle[tier].priceUsd) / separate) * 100);
}

export default async function LandingPage() {
  const signedIn = Boolean(await readSession());

  return (
    <main className="min-h-screen bg-surface text-ink">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <span className="text-lg font-semibold tracking-tight">MarketLens</span>
        <nav className="flex items-center gap-6 text-sm text-ink/70">
          <a href="#pricelens" className="hover:text-ink">
            PriceLens
          </a>
          <a href="#ranklens" className="hover:text-ink">
            RankLens
          </a>
          <a href="#pricing" className="hover:text-ink">
            Pricing
          </a>
          <Link
            href={signedIn ? '/dashboard' : '/login'}
            className="rounded-lg bg-brand px-3 py-1.5 font-medium text-on-brand hover:bg-brand-hover"
          >
            {signedIn ? 'Dashboard' : 'Sign in'}
          </Link>
        </nav>
      </header>

      <section className="mx-auto max-w-5xl px-6 pt-14 pb-20">
        <p className="text-xs font-medium uppercase tracking-widest text-brand-ink">
          Weekly competitive brief
        </p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Competitive intelligence for your business: what your market ranks for, and competitor
          price tracking.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink/70">
          Stop opening 20 tabs every morning. We watch your competitors&apos; prices and rankings,
          and send one Monday brief with what changed, what it costs you, and the three things worth
          doing this week.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href={signedIn ? '/dashboard' : '/login'}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-on-brand hover:bg-brand-hover"
          >
            {signedIn ? 'Go to dashboard' : 'Start a free trial'}
          </Link>
          <a
            href="#pricing"
            className="rounded-lg border border-line bg-card px-5 py-2.5 text-sm font-medium hover:border-ink/30"
          >
            See pricing
          </a>
        </div>
        <p className="mt-4 text-xs text-ink/50">
          No passwords. No card for the trial. Cancel by deleting your account.
        </p>
      </section>

      <section className="border-y border-line bg-card/60">
        <div className="mx-auto grid max-w-5xl gap-8 px-6 py-16 md:grid-cols-2">
          <article id="pricelens" className="scroll-mt-8">
            <h2 className="text-xl font-semibold">{PRODUCTS.pricelens.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">{PRODUCTS.pricelens.blurb}</p>
            <ul className="mt-5 space-y-2 text-sm text-ink/75">
              <li>Watch specific competitor pages, not whole sites</li>
              <li>See the exact price that changed, and when</li>
              <li>Know when you are priced above or below the market</li>
            </ul>
            <p className="mt-5 text-sm font-medium text-brand-ink">
              From ${PRODUCT_PLANS.pricelens.starter.priceUsd}/mo
            </p>
          </article>

          <article id="ranklens" className="scroll-mt-8">
            <h2 className="text-xl font-semibold">{PRODUCTS.ranklens.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">{PRODUCTS.ranklens.blurb}</p>
            <ul className="mt-5 space-y-2 text-sm text-ink/75">
              <li>Track the keywords that bring buyers, not vanity terms</li>
              <li>See which pages competitors rank with and you do not</li>
              <li>Find the gaps worth writing about next</li>
            </ul>
            <p className="mt-5 text-sm font-medium text-brand-ink">
              From ${PRODUCT_PLANS.ranklens.starter.priceUsd}/mo
            </p>
          </article>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="text-2xl font-semibold tracking-tight">How the week works</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => (
            <li key={step.n}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-semibold text-on-brand">
                {step.n}
              </span>
              <h3 className="mt-3 text-sm font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink/65">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-card/60">
        <div className="mx-auto max-w-5xl px-6 py-16">
          <h2 className="text-2xl font-semibold tracking-tight">What arrives on Monday</h2>
          <ul className="mt-6 grid gap-3 text-sm text-ink/75 sm:grid-cols-2">
            {BRIEF.map((item) => (
              <li key={item} className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-ink" />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-8 max-w-2xl text-sm leading-relaxed text-ink/60">
            Every figure in the brief is computed from your data. The written reasoning is drafted
            by a model and checked against those figures, so a number that cannot be traced is
            never published.
          </p>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-5xl scroll-mt-8 px-6 py-16">
        <h2 className="text-2xl font-semibold tracking-tight">Pricing</h2>
        <p className="mt-2 text-sm text-ink/65">
          Billed monthly in USD. Each product stands alone; the bundle is both for less.
        </p>

        <div className="mt-8 overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-ink/50">
                <th className="px-5 py-3 font-medium">Product</th>
                {TIER_ORDER.map((tier) => (
                  <th key={tier} className="px-5 py-3 font-medium capitalize">
                    {tier}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(['pricelens', 'ranklens', 'bundle'] as ProductId[]).map((product) => (
                <tr key={product} className="border-b border-line last:border-0">
                  <th scope="row" className="px-5 py-4 align-top font-medium">
                    {PRODUCTS[product].name}
                    <span className="mt-1 block max-w-[16rem] text-xs font-normal text-ink/55">
                      {PRODUCTS[product].blurb}
                    </span>
                  </th>
                  {TIER_ORDER.map((tier) => (
                    <td key={tier} className="px-5 py-4 align-top">
                      <span className="text-lg font-semibold">
                        ${PRODUCT_PLANS[product][tier].priceUsd}
                      </span>
                      <span className="text-xs text-ink/50">/mo</span>
                      {product === 'bundle' ? (
                        <span className="mt-1 block text-xs text-brand-ink">
                          saves {savings(product, tier)}%
                        </span>
                      ) : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-xs text-ink/55">
          Starter covers 5 competitors and 100 keywords. Growth and Agency scale both. Bundle
          limits are the higher of each product at the same tier.
        </p>

        <div className="mt-8">
          <Link
            href={signedIn ? '/dashboard' : '/login'}
            className="inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-on-brand hover:bg-brand-hover"
          >
            {signedIn ? 'Go to dashboard' : 'Start a free trial'}
          </Link>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-8 text-xs text-ink/50">
          <span>MarketLens, by Ajira</span>
          <span>
            <Link href={signedIn ? '/dashboard' : '/login'} className="hover:text-ink">
              {signedIn ? 'Dashboard' : 'Sign in'}
            </Link>
          </span>
        </div>
      </footer>
    </main>
  );
}
