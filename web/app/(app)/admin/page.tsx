export const dynamic = 'force-dynamic';

import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { PLANS, PLAN_ORDER, daysLeft, effectiveStatus, statusLabel } from '@/lib/plans';
import { updateTenant } from './actions';

interface Row {
  tenant_key: string;
  owner_email: string;
  display_name: string | null;
  plan: string;
  status: string;
  trial_ends_at: Date | null;
  observations: string;
}

const STATUSES = ['trialing', 'active', 'past_due', 'canceled'] as const;

const INPUT =
  'rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const saved = typeof params.saved === 'string' ? params.saved : null;
  const error = typeof params.error === 'string' ? params.error : null;

  const [tenants, audit] = await Promise.all([
    db().query<Row>(
      `SELECT t.tenant_key, t.owner_email, t.display_name,
              COALESCE(s.plan, 'starter') AS plan,
              COALESCE(s.status, 'trialing') AS status,
              s.trial_ends_at,
              (SELECT count(*) FROM price_observation p WHERE p.tenant_key = t.tenant_key) AS observations
         FROM web_tenant t
         LEFT JOIN web_subscription s ON s.tenant_key = t.tenant_key
        ORDER BY t.created_at`,
    ),
    db().query<{ admin_email: string; tenant_key: string; action: string; created_at: Date }>(
      `SELECT admin_email, tenant_key, action, created_at FROM admin_audit ORDER BY created_at DESC LIMIT 12`,
    ),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Admin</h1>
        <p className="mt-1 text-sm text-slate-500">
          Operator surface. Every save is written to the audit log below.
        </p>
      </div>

      {saved ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Saved {saved}.
        </div>
      ) : null}
      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <section className="space-y-4">
        {tenants.rows.map((row) => {
          const status = effectiveStatus(row.status, row.trial_ends_at ? row.trial_ends_at.toISOString() : null);
          return (
            <form
              key={row.tenant_key}
              action={updateTenant}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <input type="hidden" name="tenantKey" value={row.tenant_key} />

              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{row.display_name ?? row.tenant_key}</p>
                  <p className="text-xs text-slate-500">
                    {row.owner_email} · {row.tenant_key} · {Number(row.observations)} price observations
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  {statusLabel(status)}
                  {status === 'trialing' ? ` · ${daysLeft(row.trial_ends_at ? row.trial_ends_at.toISOString() : null)}d left` : ''}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1 text-xs text-slate-500">
                  Display name
                  <input
                    name="displayName"
                    defaultValue={row.display_name ?? ''}
                    className={`${INPUT} w-48`}
                    placeholder={row.tenant_key}
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-500">
                  Plan
                  <select name="plan" defaultValue={row.plan} className={INPUT}>
                    {PLAN_ORDER.map((id) => (
                      <option key={id} value={id}>
                        {PLANS[id].name} · ${PLANS[id].priceUsd}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-500">
                  Status
                  <select name="status" defaultValue={row.status} className={INPUT}>
                    {STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Save
                </button>
              </div>
            </form>
          );
        })}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold">Audit log</h2>
          <p className="mt-0.5 text-xs text-slate-500">Last 12 changes, newest first</p>
        </div>
        {audit.rows.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">No admin changes yet.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              {audit.rows.map((entry, index) => (
                <tr key={`${entry.tenant_key}-${index}`}>
                  <td className="px-5 py-2.5 font-medium">{entry.action}</td>
                  <td className="px-5 py-2.5 text-slate-600">{entry.tenant_key}</td>
                  <td className="px-5 py-2.5 text-slate-500">{entry.admin_email}</td>
                  <td className="px-5 py-2.5 text-right text-xs text-slate-400">
                    {new Date(entry.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
