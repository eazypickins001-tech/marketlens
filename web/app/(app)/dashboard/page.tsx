import { existsSync } from 'node:fs';
import { join } from 'node:path';

import Link from 'next/link';

import { getDashboard } from '@/lib/data';
import { requireSession } from '@/lib/guard';
import { loadProfile, missingProfileFields } from '@/lib/profile';

export const dynamic = 'force-dynamic';

const money = (value: number, currency: string): string =>
  `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)} ${currency}`;

const when = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'never';

const hostOf = (value: string): string => {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return value;
  }
};

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-4 sm:p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-ink/60">{label}</p>
      <p className="mt-1.5 text-xl font-semibold tabular-nums sm:mt-2 sm:text-2xl">{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink/45">{hint}</p> : null}
    </div>
  );
}

export default async function DashboardPage() {
  const { tenantKey, displayName } = await requireSession();
  const data = await getDashboard(tenantKey);
  const profile = await loadProfile(tenantKey);
  const missing = missingProfileFields(profile);
  const appRoot = process.env.APP_ROOT ?? '/opt/marketlens/app';
  const hasCatalogue = existsSync(join(appRoot, 'data', tenantKey, 'catalogue.csv'));
  const setupNeeded = missing.length > 0 || !hasCatalogue;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{displayName}</h1>
          <p className="mt-1 text-sm text-ink/60">
            Last collection: {when(data.lastCapture)}
          </p>
        </div>
        {data.pending > 0 ? (
          <Link
            href="/confirm"
            className="w-full rounded-lg bg-brand px-3.5 py-2 text-center text-sm font-medium text-on-brand hover:bg-brand-hover sm:w-auto"
          >
            Review {data.pending} item{data.pending === 1 ? '' : 's'}
          </Link>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/reports"
          className="flex-1 rounded-lg border border-line bg-card px-3.5 py-2 text-center text-sm font-medium text-ink/80 hover:bg-ink/5 sm:flex-none"
        >
          View latest brief
        </Link>
        <Link
          href="/competitors"
          className="flex-1 rounded-lg border border-line bg-card px-3.5 py-2 text-center text-sm font-medium text-ink/80 hover:bg-ink/5 sm:flex-none"
        >
          Tracked pages
        </Link>
      </div>

      {setupNeeded ? (
        <section className="rounded-xl border border-brand-ink/25 bg-brand-soft p-5">
          <h2 className="text-sm font-semibold">Finish setting up</h2>
          <p className="mt-1 text-xs text-ink/70">
            The brief gets sharper with these done. Takes about ten minutes in total.
          </p>
          <ol className="mt-3 space-y-2 text-sm">
            <li className="flex items-center justify-between gap-3">
              <span>
                {missing.length === 0
                  ? 'Business profile: done'
                  : `Business profile: ${missing.join(', ')}`}
              </span>
              <Link href="/profile" className="shrink-0 font-medium text-brand-ink hover:underline">
                {missing.length === 0 ? 'Edit' : 'Add details'}
              </Link>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>
                {hasCatalogue
                  ? 'PriceLens: catalogue connected'
                  : 'PriceLens: add your catalogue and competitor pages'}
              </span>
              <Link href="/onboarding" className="shrink-0 font-medium text-brand-ink hover:underline">
                {hasCatalogue ? 'Update' : 'Start'}
              </Link>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>RankLens: connect a project to see search positions</span>
              <a href="/go/ranklens" className="shrink-0 font-medium text-brand-ink hover:underline">
                Open
              </a>
            </li>
          </ol>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Tracked prices" value={String(data.sources)} hint="competitor pages" />
        <Stat label="Products" value={String(data.trackedProducts)} hint="distinct pages monitored" />
        <Stat label="Confirmed links" value={String(data.confirmed)} hint="your decisions" />
        <Stat
          label="Awaiting you"
          value={String(data.pending)}
          hint={data.pending === 0 ? 'nothing to review' : 'approve, link or ignore'}
        />
      </div>

      <section className="rounded-xl border border-line bg-card">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">Recent price movements</h2>
          <p className="mt-0.5 text-xs text-ink/60">Between the last two collections per page</p>
        </div>

        {data.changes.length === 0 ? (
          <p className="px-5 py-8 text-sm text-ink/60">
            No price movement yet. The first run is a baseline; movements appear from the second
            collection onward.
          </p>
        ) : (
          <>
            <div className="divide-y divide-line md:hidden">
              {data.changes.map((change) => {
                const down = change.deltaPct < 0;
                return (
                  <div
                    key={`m-${change.competitorItemId}-${change.capturedAt}`}
                    className="px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {change.title ?? hostOf(change.competitorItemId)}
                        </p>
                        <p className="mt-0.5 text-xs text-ink/45">
                          {hostOf(change.competitorItemId)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                          down ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {change.deltaPct > 0 ? '+' : ''}
                        {change.deltaPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3 text-xs text-ink/60">
                      <span className="tabular-nums">
                        {money(change.previous, change.currency)} →{' '}
                        <strong className="font-medium text-ink">
                          {money(change.price, change.currency)}
                        </strong>
                      </span>
                      <span className="shrink-0 text-ink/45">{when(change.capturedAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-ink/60">
                    <th className="px-5 py-2.5 font-medium">Page</th>
                    <th className="px-5 py-2.5 text-right font-medium">Was</th>
                    <th className="px-5 py-2.5 text-right font-medium">Now</th>
                    <th className="px-5 py-2.5 text-right font-medium">Change</th>
                    <th className="px-5 py-2.5 text-right font-medium">Seen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.changes.map((change) => {
                    const down = change.deltaPct < 0;
                    return (
                      <tr key={`${change.competitorItemId}-${change.capturedAt}`}>
                        <td className="px-5 py-3">
                          <span className="font-medium">
                            {change.title ?? hostOf(change.competitorItemId)}
                          </span>
                          <span className="ml-2 text-xs text-ink/45">
                            {hostOf(change.competitorItemId)}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right tabular-nums text-ink/60">
                          {money(change.previous, change.currency)}
                        </td>
                        <td className="px-5 py-3 text-right font-medium tabular-nums">
                          {money(change.price, change.currency)}
                        </td>
                        <td
                          className={`px-5 py-3 text-right tabular-nums ${down ? 'text-emerald-600' : 'text-rose-600'}`}
                        >
                          {change.deltaPct > 0 ? '+' : ''}
                          {change.deltaPct.toFixed(1)}%
                        </td>
                        <td className="px-5 py-3 text-right text-xs text-ink/45">
                          {when(change.capturedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
