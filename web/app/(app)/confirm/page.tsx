import { getPending, getSources } from '@/lib/data';
import { requireSession } from '@/lib/guard';
import { approve, ignore, link, reject } from './actions';

export const dynamic = 'force-dynamic';

const hostOf = (value: string): string => {
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch {
    return value;
  }
};

const BUTTON =
  'rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50';
const PRIMARY =
  'rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700';

export default async function ConfirmPage(
  { searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> },
) {
  const params = await searchParams;
  const ran = typeof params.ran === 'string' ? params.ran : null;
  const { tenantKey } = await requireSession();
  const [pending, sources] = await Promise.all([getPending(tenantKey), getSources(tenantKey)]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Confirm matches</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Nothing alerts until you decide. Approving a pair makes it alertable; linking attaches a
          product the matcher could not identify; ignoring leaves it untracked.
        </p>
      </div>

      {ran ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          Collection finished: {ran}
        </div>
      ) : null}

      {pending.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-10 text-center">
          <p className="text-sm font-medium">Nothing to confirm.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Every tracked product has a decision. New items appear after the next collection.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {pending.map((row) => {
            const unmatched = row.method === 'unmatched';
            return (
              <div key={`${row.catalogueItemId}|${row.competitorItemId}`} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{row.label}</p>
                    <p className="mt-0.5 text-sm text-slate-500">
                      {unmatched ? (
                        <>No competitor page could be identified</>
                      ) : (
                        <>
                          vs {row.competitor || hostOf(row.competitorItemId)}
                        </>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {unmatched ? 'unmatched' : `tier ${row.tier} · ${row.method}`}
                      {unmatched ? '' : ` · confidence ${row.confidence.toFixed(2)}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {unmatched ? (
                      <form action={link} className="flex items-center gap-2">
                        <input type="hidden" name="catalogueItemId" value={row.catalogueItemId} />
                        <select
                          name="competitorItemId"
                          required
                          defaultValue=""
                          className="max-w-56 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="" disabled>
                            Choose a page…
                          </option>
                          {sources.map((source) => (
                            <option key={source.url} value={source.url}>
                              {source.title ?? hostOf(source.url)}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className={PRIMARY}>
                          Link
                        </button>
                      </form>
                    ) : (
                      <>
                        <form action={approve}>
                          <input type="hidden" name="catalogueItemId" value={row.catalogueItemId} />
                          <input type="hidden" name="competitorItemId" value={row.competitorItemId} />
                          <button type="submit" className={PRIMARY}>
                            Approve
                          </button>
                        </form>
                        <form action={reject}>
                          <input type="hidden" name="catalogueItemId" value={row.catalogueItemId} />
                          <input type="hidden" name="competitorItemId" value={row.competitorItemId} />
                          <input type="hidden" name="reason" value="rejected in web" />
                          <button type="submit" className={BUTTON}>
                            Reject
                          </button>
                        </form>
                      </>
                    )}

                    <form action={ignore}>
                      <input type="hidden" name="catalogueItemId" value={row.catalogueItemId} />
                      <button type="submit" className="rounded-lg px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-50">
                        Ignore
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {sources.length > 0 ? (
        <p className="text-xs text-slate-400">
          {sources.length} monitored page{sources.length === 1 ? '' : 's'} available for linking.
        </p>
      ) : null}
    </div>
  );
}
