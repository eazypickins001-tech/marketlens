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
        <h1 className="text-xl font-semibold tracking-tight">PriceLens</h1>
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
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="catalogue" className="block text-sm font-medium">
              Your catalogue
            </label>
            <a
              href="/onboarding/sample"
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Download a sample CSV
            </a>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Required columns: <code className="rounded bg-slate-100 px-1">title</code> and{' '}
            <code className="rounded bg-slate-100 px-1">price</code>. Optional:{' '}
            <code className="rounded bg-slate-100 px-1">sku, gtin, brand, pack_size, currency, url</code>.
          </p>

          <div className="mt-3">
            <label
              htmlFor="catalogueFile"
              className="block text-xs font-medium text-slate-600"
            >
              Upload a .csv file
            </label>
            <input
              id="catalogueFile"
              name="catalogueFile"
              type="file"
              accept=".csv,text/csv"
              className="mt-1 block w-full cursor-pointer rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-slate-200 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:border-slate-400"
            />
            <p className="mt-1 text-xs text-slate-400">
              Maximum 2 MB. If you upload a file it is used instead of the text below.
            </p>
          </div>

          <div className="mt-4">
            <label
              htmlFor="catalogue"
              className="block text-xs font-medium text-slate-600"
            >
              or paste the rows
            </label>
            <textarea
              id="catalogue"
              name="catalogue"
              rows={8}
              spellCheck={false}
              placeholder={SAMPLE}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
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
