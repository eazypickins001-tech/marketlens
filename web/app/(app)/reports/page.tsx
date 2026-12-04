export const dynamic = 'force-dynamic';

import Link from 'next/link';

import { getBrief, getBriefSummaries } from '@/lib/data';
import { requireSession } from '@/lib/guard';

const when = (iso: string): string =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { tenantKey } = await requireSession();
  const params = await searchParams;
  const summaries = await getBriefSummaries(tenantKey);
  const selectedId = params.id ?? summaries[0]?.id;
  const brief = selectedId ? await getBrief(tenantKey, selectedId) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Reports</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink/60">
          Every brief from a collection is saved here. The email is a copy, not the only place.
        </p>
      </div>

      {summaries.length === 0 ? (
        <section className="rounded-xl border border-line bg-card px-5 py-10 text-center">
          <p className="text-sm font-medium">No brief yet.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink/60">
            Connect your catalogue and competitor pages, then run a collection.
          </p>
          <Link
            href="/onboarding"
            className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover"
          >
            Open PriceLens
          </Link>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
          <aside className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-ink/50">History</p>
            <nav className="flex gap-2 overflow-x-auto pb-2 lg:block lg:space-y-1 lg:overflow-visible lg:pb-0">
              {summaries.map((item) => (
                <Link
                  key={item.id}
                  href={`/reports?id=${item.id}`}
                  className={`block w-60 shrink-0 rounded-lg border px-3 py-2 text-sm lg:w-auto ${
                    item.id === brief?.id
                      ? 'border-brand-ink/30 bg-brand-soft text-ink'
                      : 'border-line bg-card text-ink/70 hover:bg-ink/5'
                  }`}
                >
                  <span className="block font-medium">{when(item.createdAt)}</span>
                  <span className="mt-0.5 block truncate text-xs text-ink/45">
                    {item.summary ?? 'Collection run'}
                  </span>
                </Link>
              ))}
            </nav>
          </aside>

          <section className="min-w-0">
            {brief ? (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold">{when(brief.createdAt)}</h2>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                    <a
                      href={`/reports/${brief.id}/pdf`}
                      className="rounded-lg bg-brand px-3 py-1.5 text-center text-xs font-medium text-on-brand hover:bg-brand-hover"
                    >
                      Download PDF
                    </a>
                    <a
                      href={`/reports/${brief.id}/raw`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-center text-xs font-medium text-brand-ink hover:underline"
                    >
                      Open in a new tab
                    </a>
                  </div>
                </div>
                <iframe
                  title="Brief"
                  srcDoc={brief.html}
                  sandbox=""
                  className="h-[70vh] min-h-[480px] w-full rounded-xl border border-line bg-white sm:h-[920px]"
                />
              </>
            ) : (
              <p className="text-sm text-ink/60">That report could not be found.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
