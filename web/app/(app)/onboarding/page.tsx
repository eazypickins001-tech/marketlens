export const dynamic = 'force-dynamic';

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Start tracking</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Paste your catalogue and the competitor pages to watch. The first run only records prices -
          changes appear from the next collection onward.
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <form action={runOnboarding} className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <label htmlFor="catalogue" className="block text-sm font-medium">
            Your catalogue (CSV)
          </label>
          <p className="mt-0.5 text-xs text-slate-500">
            Required columns: <code className="rounded bg-slate-100 px-1">title</code> and{' '}
            <code className="rounded bg-slate-100 px-1">price</code>. Optional:{' '}
            <code className="rounded bg-slate-100 px-1">sku, gtin, brand, pack_size, currency, url</code>.
          </p>
          <textarea
            id="catalogue"
            name="catalogue"
            rows={8}
            required
            spellCheck={false}
            placeholder={SAMPLE}
            className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <label htmlFor="competitors" className="block text-sm font-medium">
            Competitor pages
          </label>
          <p className="mt-0.5 text-xs text-slate-500">
            One per line: <code className="rounded bg-slate-100 px-1">Name|url</code>, or just a URL.
          </p>
          <textarea
            id="competitors"
            name="competitors"
            rows={4}
            required
            spellCheck={false}
            placeholder={COMPETITORS}
            className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </section>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Save and run collection
          </button>
          <span className="text-xs text-slate-500">
            Takes up to two minutes - each page is rendered in Chrome.
          </span>
        </div>
      </form>
    </div>
  );
}
