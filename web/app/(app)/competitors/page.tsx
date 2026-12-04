export const dynamic = 'force-dynamic';

import Link from 'next/link';

import { getCompetitors, type CompetitorStatus } from '@/lib/data';
import { requireSession } from '@/lib/guard';

const money = (value: number | null, currency: string | null): string =>
  value === null
    ? '—'
    : `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)} ${currency ?? ''}`.trim();

const when = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'never';

const hostOf = (value: string): string => {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return value;
  }
};

const STATUS: Record<CompetitorStatus, { label: string; className: string }> = {
  confirmed: { label: 'Confirmed', className: 'bg-emerald-50 text-emerald-700' },
  pending: { label: 'Needs review', className: 'bg-amber-50 text-amber-800' },
  rejected: { label: 'Rejected', className: 'bg-rose-50 text-rose-700' },
  untracked: { label: 'No decision', className: 'bg-ink/5 text-ink/60' },
};

export default async function CompetitorsPage() {
  const { tenantKey } = await requireSession();
  const rows = await getCompetitors(tenantKey);
  const pending = rows.filter((row) => row.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Competitor pages</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink/60">
            Every page PriceLens is watching, with the last price it saw. Nothing alerts until the
            match is confirmed.
          </p>
        </div>
        {pending > 0 ? (
          <Link
            href="/confirm"
            className="rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover"
          >
            Review {pending} page{pending === 1 ? '' : 's'}
          </Link>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <section className="rounded-xl border border-line bg-card px-5 py-10 text-center">
          <p className="text-sm font-medium">No competitor pages yet.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink/60">
            Add three to five product pages in PriceLens and run a collection.
          </p>
          <Link
            href="/onboarding"
            className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover"
          >
            Open PriceLens
          </Link>
        </section>
      ) : (
        <section className="rounded-xl border border-line bg-card">
          <div className="divide-y divide-line md:hidden">
            {rows.map((row) => {
              const status = STATUS[row.status];
              return (
                <div key={`m-${row.url}`} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <a
                      href={row.url}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 flex-1 font-medium text-ink hover:text-brand-ink hover:underline"
                    >
                      {row.title ?? hostOf(row.url)}
                    </a>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}
                    >
                      {status.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-ink/45">{hostOf(row.url)}</p>
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium tabular-nums">
                      {money(row.lastPrice, row.currency)}
                    </span>
                    <span className="text-ink/45">{when(row.lastSeen)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-ink/60">
                  <th className="px-5 py-3 font-medium">Page</th>
                  <th className="px-5 py-3 text-right font-medium">Last price</th>
                  <th className="px-5 py-3 text-right font-medium">Last seen</th>
                  <th className="px-5 py-3 text-right font-medium">Your decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => {
                  const status = STATUS[row.status];
                  return (
                    <tr key={row.url}>
                      <td className="px-5 py-3">
                        <a
                          href={row.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-ink hover:text-brand-ink hover:underline"
                        >
                          {row.title ?? hostOf(row.url)}
                        </a>
                        <span className="mt-0.5 block text-xs text-ink/45">{hostOf(row.url)}</span>
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {money(row.lastPrice, row.currency)}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-ink/50">
                        {when(row.lastSeen)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}>
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="text-xs text-ink/45">
        {rows.length} page{rows.length === 1 ? '' : 's'} watched. Prices are read from public pages
        at each collection. “Confirmed” means you approved the match; “No decision” means the page
        is tracked but you have not approved a link.
      </p>
    </div>
  );
}
