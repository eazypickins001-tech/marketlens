import type { Metadata } from 'next';
import Link from 'next/link';

import { requestManagedSetup } from './managed-actions';
import { PRODUCTS, PRODUCT_PLANS, TIER_ORDER, type ProductId } from '@/lib/products';
import { readSession } from '@/lib/session';
import { LandingMenu } from './landing-menu';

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

const COMPARE_ROWS = [
  ['Entry price / month', '$19 / $29 / $39', '$39.95', '$99', '$139.95', 'from $129'],
  ['Competitor price tracking', 'Core', 'Yes', 'Yes', 'Not the focus', 'Not the focus'],
  ['Search rank tracking', 'Included in RankLens', 'No', 'No', 'Yes', 'Yes'],
  ['Fixes applied as GitHub pull requests', 'Built in', 'No', 'No', 'No', 'No'],
  ['Both datasets in one weekly email', 'Yes', 'No', 'No', 'No', 'No'],
  ['Product matches a human confirms', 'Built in', 'Paid add-on', 'Add-on or service', 'Not offered', 'Not offered'],
  ['Done-for-you setup', 'Optional', 'No', 'No', 'No', 'No'],
] as const;

const COMPARE_BRANDS = ['Price2Spy', 'Prisync', 'Semrush', 'Ahrefs'] as const;

function savings(product: ProductId, tier: (typeof TIER_ORDER)[number]): number {
  if (product !== 'bundle') return 0;
  const separate =
    PRODUCT_PLANS.pricelens[tier].priceUsd + PRODUCT_PLANS.ranklens[tier].priceUsd;
  return Math.round(((separate - PRODUCT_PLANS.bundle[tier].priceUsd) / separate) * 100);
}

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const signedIn = Boolean(await readSession());
  const params = await searchParams;
  const managed = typeof params.managed === 'string' ? params.managed : null;

  return (
    <main className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <span className="text-lg font-semibold tracking-tight">MarketLens</span>
          <nav className="hidden items-center gap-6 text-sm text-ink/70 md:flex">
            <a href="#pricelens" className="hover:text-ink">
              PriceLens
            </a>
            <a href="#ranklens" className="hover:text-ink">
              RankLens
            </a>
            <a href="#pricing" className="hover:text-ink">
              Pricing
            </a>
            <a href="#compare" className="hover:text-ink">
              Compare
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href={signedIn ? '/dashboard' : '/login'}
              className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-on-brand hover:bg-brand-hover"
            >
              {signedIn ? 'Dashboard' : 'Sign in'}
            </Link>
            <LandingMenu signedIn={signedIn} />
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-brand-ink">
              Weekly competitive brief
            </p>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Competitive intelligence for your business: what your market ranks for, and competitor
              price tracking.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink/70">
              Stop opening 20 tabs every morning. We watch your competitors&apos; prices and
              rankings, and send one Monday brief with what changed, what it costs you, and the three
              things worth doing this week.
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
              No passwords. 14-day free trial, no card. Cancel by deleting your account.
            </p>
          </div>

          <figure className="relative">
            <div className="rounded-xl border border-line bg-card shadow-xl">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="flex items-center gap-2 text-xs font-semibold">
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-brand text-[10px] font-bold text-on-brand">
                    M
                  </span>
                  MarketLens
                </span>
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-on-accent">
                  Sample brief
                </span>
              </div>

              <div className="px-4 py-4">
                <p className="text-[11px] uppercase tracking-wide text-ink/45">
                  Monday 08:00 · Weekly brief
                </p>
                <p className="mt-1 text-sm font-semibold">
                  3 price changes, 1 gap worth closing
                </p>

                <ul className="mt-3 space-y-2 text-xs text-ink/75">
                  <li className="flex items-start justify-between gap-3">
                    <span>Aster Home cut the kettle to $24.50 (was $27.90)</span>
                    <span className="shrink-0 rounded bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-rose-500">
                      -12%
                    </span>
                  </li>
                  <li className="flex items-start justify-between gap-3">
                    <span>You moved to #7 for &ldquo;electric kettle&rdquo; (was #4)</span>
                    <span className="shrink-0 rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500">
                      -3
                    </span>
                  </li>
                  <li className="flex items-start justify-between gap-3">
                    <span>Aster ranks with /guides/kettle-size, you have no page</span>
                    <span className="shrink-0 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand-ink">
                      gap
                    </span>
                  </li>
                </ul>

                <div className="mt-4 rounded-lg bg-brand-soft p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-ink">
                    This week
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ink/75">
                    Match the kettle price, publish the size guide, leave the rest alone.
                  </p>
                </div>

                <p className="mt-3 text-[10px] text-ink/40">
                  Every figure computed from your data. The note is checked against those figures.
                </p>
              </div>
            </div>
            <figcaption className="mt-2 text-center text-[11px] text-ink/40">
              What lands in your inbox, not a dashboard you forget.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="border-y border-line bg-card/60">
        <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-2">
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
              <li>Approve on-page fixes and open a GitHub pull request</li>
            </ul>
            <p className="mt-5 text-sm font-medium text-brand-ink">
              From ${PRODUCT_PLANS.ranklens.starter.priceUsd}/mo
            </p>
          </article>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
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
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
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

      <section id="pricing" className="mx-auto max-w-5xl scroll-mt-8 px-4 py-12 sm:px-6 sm:py-16">
        <h2 className="text-2xl font-semibold tracking-tight">Pricing</h2>
        <p className="mt-2 text-sm text-ink/65">
          Billed monthly in USD. Each product stands alone; the bundle is both for less.
        </p>

        <div className="mt-6 grid gap-3 md:hidden">
          {(['pricelens', 'ranklens', 'bundle'] as ProductId[]).map((product) => (
            <div key={product} className="rounded-xl border border-line bg-card p-4">
              <h3 className="text-sm font-semibold">{PRODUCTS[product].name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink/60">{PRODUCTS[product].blurb}</p>
              <div className="mt-2 divide-y divide-line">
                {TIER_ORDER.map((tier) => (
                  <div key={tier} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="capitalize text-ink/65">{tier}</span>
                    <span className="text-right">
                      <strong>${PRODUCT_PLANS[product][tier].priceUsd}</strong>
                      <span className="text-xs text-ink/50">/mo</span>
                      {product === 'bundle' ? (
                        <span className="block text-xs text-brand-ink">
                          saves {savings(product, tier)}%
                        </span>
                      ) : null}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 hidden overflow-x-auto rounded-xl border border-line bg-card md:block">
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
          limits are the higher of each product at the same tier. The 14-day trial covers both
          products; after it ends you keep the product you pay for, or the bundle. Site audits and
          fix proposals do not use a SERP provider. Rank checks do, and heavy users can connect
          their own DataForSEO key.
        </p>

        <div className="mt-8">
          <Link
            href={signedIn ? '/dashboard' : '/login'}
            className="inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-on-brand hover:bg-brand-hover"
          >
            {signedIn ? 'Go to dashboard' : 'Start a free trial'}
          </Link>
          <p className="mt-3 text-sm text-ink/60">
            Busy week?{' '}
            <a href="#managed" className="font-medium text-brand-ink hover:underline">
              We can set it up for you
            </a>
            .
          </p>
        </div>
      </section>

      <section id="compare" className="mx-auto max-w-5xl scroll-mt-8 px-4 py-12 sm:px-6 sm:py-16">
        <h2 className="text-2xl font-semibold tracking-tight">How we compare</h2>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Price monitoring and rank tracking are usually sold as separate tools, priced for teams.
          We sell both datasets to one shop, and put the decisions in one weekly email.
        </p>

        <div className="mt-6 space-y-3 md:hidden">
          <div className="rounded-xl border border-brand-ink/25 bg-brand-soft p-4">
            <p className="text-sm font-semibold">MarketLens</p>
            <dl className="mt-2 space-y-1.5 text-sm">
              {COMPARE_ROWS.map((row) => (
                <div key={row[0]} className="flex justify-between gap-3">
                  <dt className="text-ink/65">{row[0]}</dt>
                  <dd className="text-right font-medium">{row[1]}</dd>
                </div>
              ))}
            </dl>
          </div>
          <details className="rounded-xl border border-line bg-card p-4">
            <summary className="cursor-pointer text-sm font-semibold">
              Compare with Price2Spy, Prisync, Semrush and Ahrefs
            </summary>
            <div className="mt-3 space-y-4">
              {COMPARE_BRANDS.map((brand, index) => (
                <div key={brand}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{brand}</p>
                  <dl className="mt-1 space-y-1 text-sm">
                    {COMPARE_ROWS.map((row) => (
                      <div key={row[0]} className="flex justify-between gap-3">
                        <dt className="text-ink/60">{row[0]}</dt>
                        <dd className="text-right">{row[index + 2]}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </details>
        </div>

        <div className="mt-6 hidden overflow-x-auto rounded-xl border border-line bg-card md:block">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-ink/50">
                <th className="px-4 py-3 font-medium">&nbsp;</th>
                <th className="bg-brand-soft px-4 py-3 font-semibold text-ink">MarketLens</th>
                {COMPARE_BRANDS.map((brand) => (
                  <th key={brand} className="px-4 py-3 font-medium">
                    {brand}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {COMPARE_ROWS.map((row) => (
                <tr key={row[0]}>
                  <th scope="row" className="px-4 py-3 align-top font-medium text-ink/80">
                    {row[0]}
                  </th>
                  {row.slice(1).map((cell, index) => (
                    <td
                      key={index}
                      className={`px-4 py-3 align-top ${
                        index === 0 ? 'bg-brand-soft/70 font-medium text-ink' : 'text-ink/70'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-xs text-ink/50">
          Competitor figures are entry monthly tiers from their public pricing pages, checked
          December 2026. Features and limits differ by tier. MarketLens figures are our Starter
          tiers: PriceLens $19, RankLens $29, bundle $39.
        </p>
      </section>

      <section className="border-t border-line bg-card/60">
        <div id="managed" className="mx-auto max-w-5xl scroll-mt-8 px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid gap-10 md:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-brand-ink">
                Done for you
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                Too busy to set it up yourself?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">
                We add your catalogue, map every competitor product, confirm the uncertain matches
                with you once, and hand over your first brief. One setup fee, then the normal
                monthly price. A few stores each month, so we do it properly.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-ink/75">
                <li>Bring your store URL and the competitors you already watch</li>
                <li>We ask questions once, not every week</li>
                <li>You get the same weekly brief, with the matching already done</li>
              </ul>
            </div>

            <div>
              {managed === 'sent' ? (
                <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                  Thanks. That reached us, and we reply within one working day.
                </div>
              ) : null}
              {managed === 'invalid' ? (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  Add a valid email and your store URL, then try again.
                </div>
              ) : null}

              <form
                action={requestManagedSetup}
                className="rounded-xl border border-line bg-card p-5"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs text-ink/60">
                    Work email
                    <input
                      type="email"
                      name="email"
                      required
                      autoComplete="email"
                      placeholder="you@company.com"
                      className="rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-ink/60">
                    Store URL
                    <input
                      type="text"
                      name="store"
                      required
                      placeholder="https://yourstore.com"
                      className="rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                  </label>
                </div>

                <label className="mt-3 flex flex-col gap-1 text-xs text-ink/60">
                  How many competitors do you watch?
                  <input
                    type="text"
                    name="competitors"
                    placeholder="3 to 5"
                    className="rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </label>

                <label className="mt-3 flex flex-col gap-1 text-xs text-ink/60">
                  Anything we should know?
                  <textarea
                    name="note"
                    rows={3}
                    placeholder="Category, markets, or the products you care about most."
                    className="resize-y rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </label>

                <input
                  type="text"
                  name="company_website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden
                  className="hidden"
                />

                <button
                  type="submit"
                  className="mt-4 w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-on-brand hover:bg-brand-hover"
                >
                  Ask about managed setup
                </button>
                <p className="mt-2 text-xs text-ink/50">
                  We use this to reply. No newsletter, no list.
                </p>
              </form>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-xs text-ink/50 sm:px-6">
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
