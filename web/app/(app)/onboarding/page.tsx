export const dynamic = 'force-dynamic';

import { requireSession } from '@/lib/guard';
import { loadProfile } from '@/lib/profile';
import { runOnboarding } from './actions';

const SAMPLE = `title,price,currency,brand,sku
Xiaomi Mi LED Smart Bulb White and Color,39000,RWF,Xiaomi,KDL-XM-BULB-1
LED Bulb Model G95,4500,RWF,Generic,MUR-G95`;

const COMPETITORS = `Kigali Discount|https://www.kigalidiscount.com/collections/frontpage/products/xiaomi-mi-led-smart-bulb-white-and-color
Murukali|https://murukali.com/products/led-bulb-model-g95`;

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = typeof params.error === 'string' ? params.error : null;
  const welcome = params.welcome === '1';
  const { tenantKey } = await requireSession();
  const profile = await loadProfile(tenantKey);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">PriceLens</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink/60">
          Paste your catalogue and the competitor pages to watch. The first run only records prices -
          changes appear from the next collection onward.
        </p>
      </div>

      {welcome ? (
        <div className="rounded-lg border border-brand-ink/25 bg-brand-soft px-4 py-3 text-sm text-ink">
          Welcome. Two short steps: tell us about the business, then add the competitor pages you
          watch. The first run is a baseline.
        </div>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <form action={runOnboarding} className="space-y-6">
        <section className="space-y-4 rounded-xl border border-line bg-card p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-medium">Your business</h2>
            <p className="mt-0.5 text-xs text-ink/60">
              Used to title the brief and, if you ask for help, to know who we are talking to.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Business name</span>
              <input
                name="businessName"
                defaultValue={profile?.businessName ?? ''}
                placeholder="GreenBuild Construction Ltd"
                className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Your name</span>
              <input
                name="contactName"
                defaultValue={profile?.contactName ?? ''}
                placeholder="Aline Uwase"
                className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Store URL</span>
              <input
                name="storeUrl"
                defaultValue={profile?.storeUrl ?? ''}
                placeholder="https://yourstore.com"
                className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Phone (optional)</span>
              <input
                name="phone"
                defaultValue={profile?.phone ?? ''}
                placeholder="+250 7xx xxx xxx"
                className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Country</span>
              <select
                name="country"
                defaultValue={profile?.country ?? 'Rwanda'}
                className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                {['Rwanda', 'Kenya', 'Uganda', 'Tanzania', 'Nigeria', 'Ghana', 'South Africa', 'Other'].map(
                  (country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
        </section>
        <section className="rounded-xl border border-line bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="catalogue" className="block text-sm font-medium">
              Your catalogue
            </label>
            <a
              href="/onboarding/sample"
              className="text-xs font-medium text-brand-ink hover:underline"
            >
              Download a sample CSV
            </a>
          </div>
          <p className="mt-0.5 text-xs text-ink/60">
            Required columns: <code className="rounded bg-ink/5 px-1">title</code> and{' '}
            <code className="rounded bg-ink/5 px-1">price</code>. Optional:{' '}
            <code className="rounded bg-ink/5 px-1">sku, gtin, brand, pack_size, currency, url</code>.
          </p>

          <div className="mt-3">
            <label
              htmlFor="catalogueFile"
              className="block text-xs font-medium text-ink/70"
            >
              Upload a .csv file
            </label>
            <input
              id="catalogueFile"
              name="catalogueFile"
              type="file"
              accept=".csv,text/csv"
              className="mt-1 block w-full cursor-pointer rounded-lg border border-dashed border-line bg-surface px-3 py-2.5 text-xs text-ink/70 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-ink/10 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink/80 hover:border-brand"
            />
            <p className="mt-1 text-xs text-ink/45">
              Maximum 2 MB. If you upload a file it is used instead of the text below.
            </p>
          </div>

          <div className="mt-4">
            <label
              htmlFor="catalogue"
              className="block text-xs font-medium text-ink/70"
            >
              or paste the rows
            </label>
            <textarea
              id="catalogue"
              name="catalogue"
              rows={8}
              spellCheck={false}
              placeholder={SAMPLE}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 font-mono text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </div>
        </section>

        <section className="rounded-xl border border-line bg-card p-4 sm:p-5">
          <label htmlFor="competitors" className="block text-sm font-medium">
            Competitor pages
          </label>
          <p className="mt-0.5 text-xs text-ink/60">
            One per line: <code className="rounded bg-ink/5 px-1">Name|url</code>, or just a URL.
          </p>
          <textarea
            id="competitors"
            name="competitors"
            rows={4}
            required
            spellCheck={false}
            placeholder={COMPETITORS}
            className="mt-3 w-full rounded-lg border border-line px-3 py-2 font-mono text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </section>

        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <button
            type="submit"
            className="w-full rounded-lg bg-brand px-4 py-2 text-center text-sm font-medium text-on-brand hover:bg-brand-hover sm:w-auto"
          >
            Save and run collection
          </button>
          <span className="text-xs text-ink/60">
            Takes up to two minutes - each page is rendered in Chrome.
          </span>
        </div>
      </form>
    </div>
  );
}
