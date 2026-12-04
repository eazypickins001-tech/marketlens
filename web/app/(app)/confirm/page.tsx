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
  'rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5 flex-1 text-center sm:flex-none';
const PRIMARY =
  'rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-on-brand hover:bg-brand-hover flex-1 text-center sm:flex-none';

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
        <p className="mt-1 max-w-2xl text-sm text-ink/60">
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
        <div className="rounded-xl border border-line bg-card px-5 py-10 text-center">
          <p className="text-sm font-medium">Nothing to confirm.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink/60">
            Every tracked product has a decision. New items appear after the next collection.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-line rounded-xl border border-line bg-card">
          {pending.map((row) => {
            const unmatched = row.method === 'unmatched';
            return (
              <div key={`${row.catalogueItemId}|${row.competitorItemId}`} className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{row.label}</p>
                    <p className="mt-0.5 text-sm text-ink/60">
                      {unmatched ? (
                        <>No competitor page could be identified</>
                      ) : (
                        <>
                          vs {row.competitor || hostOf(row.competitorItemId)}
                        </>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-ink/45">
                      {unmatched ? 'unmatched' : `tier ${row.tier} · ${row.method}`}
                      {unmatched ? '' : ` · confidence ${row.confidence.toFixed(2)}`}
                    </p>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    {unmatched ? (
                      <form action={link} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                        <input type="hidden" name="catalogueItemId" value={row.catalogueItemId} />
                        <select
                          name="competitorItemId"
                          required
                          defaultValue=""
                          className="w-full rounded-lg border border-line bg-card px-2 py-1.5 text-xs sm:max-w-56"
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
                      <button type="submit" className="rounded-lg px-3 py-1.5 text-xs text-ink/60 hover:bg-ink/5">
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
        <p className="text-xs text-ink/45">
          {sources.length} monitored page{sources.length === 1 ? '' : 's'} available for linking.
        </p>
      ) : null}
    </div>
  );
}
