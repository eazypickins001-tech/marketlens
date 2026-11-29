import Link from 'next/link';

import { getDashboard } from '@/lib/data';
import { requireSession } from '@/lib/guard';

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
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

export default async function DashboardPage() {
  const { tenantKey, displayName } = await requireSession();
  const data = await getDashboard(tenantKey);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{displayName}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Last collection: {when(data.lastCapture)}
          </p>
        </div>
        {data.pending > 0 ? (
          <Link
            href="/confirm"
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Review {data.pending} item{data.pending === 1 ? '' : 's'}
          </Link>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Tracked prices" value={String(data.sources)} hint="competitor pages" />
        <Stat label="Products" value={String(data.trackedProducts)} hint="distinct pages monitored" />
        <Stat label="Confirmed links" value={String(data.confirmed)} hint="your decisions" />
        <Stat
          label="Awaiting you"
          value={String(data.pending)}
          hint={data.pending === 0 ? 'nothing to review' : 'approve, link or ignore'}
        />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold">Recent price movements</h2>
          <p className="mt-0.5 text-xs text-slate-500">Between the last two collections per page</p>
        </div>

        {data.changes.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500">
            No price movement yet. The first run is a baseline; movements appear from the second
            collection onward.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-2.5 font-medium">Page</th>
                <th className="px-5 py-2.5 text-right font-medium">Was</th>
                <th className="px-5 py-2.5 text-right font-medium">Now</th>
                <th className="px-5 py-2.5 text-right font-medium">Change</th>
                <th className="px-5 py-2.5 text-right font-medium">Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.changes.map((change) => {
                const down = change.deltaPct < 0;
                return (
                  <tr key={`${change.competitorItemId}-${change.capturedAt}`}>
                    <td className="px-5 py-3">
                      <span className="font-medium">{change.title ?? hostOf(change.competitorItemId)}</span>
                      <span className="ml-2 text-xs text-slate-400">{hostOf(change.competitorItemId)}</span>
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-slate-500">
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
                    <td className="px-5 py-3 text-right text-xs text-slate-400">
                      {when(change.capturedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
