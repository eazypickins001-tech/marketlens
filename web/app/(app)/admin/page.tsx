export const dynamic = 'force-dynamic';

import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { resolveLimits } from '@/lib/limits';
import { PLANS, PLAN_ORDER, daysLeft, effectiveStatus, planOf, statusLabel } from '@/lib/plans';
import { PRODUCTS, PRODUCT_ORDER } from '@/lib/products';
import { activateTenant, createTenant, deleteTenant, resolvePaymentRequest, runTenantNow, updateTenant } from './actions';

interface Row {
  tenant_key: string;
  owner_email: string;
  display_name: string | null;
  product: string;
  plan: string;
  status: string;
  trial_ends_at: Date | null;
  override_competitors: number | null;
  override_catalogue_rows: number | null;
  floor_margin_pct: string | null;
  observations: string;
  last_open: Date | null;
  last_click: Date | null;
  opens_7d: string;
  clicks_7d: string;
}

const STATUSES = ['trialing', 'active', 'past_due', 'canceled'] as const;

interface PaymentRow {
  reference: string;
  tenant_key: string;
  product: string;
  plan: string;
  amount_usd: string;
  created_at: Date;
}

const INPUT =
  'rounded-lg border border-line px-2 py-1.5 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/20';
const BTN =
  'rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink/80 hover:bg-ink/5';
const PRIMARY =
  'rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-on-brand hover:bg-brand-hover';
const DANGER =
  'rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50';

/** Short relative age for engagement dates. */
function ago(value: Date | null): string {
  if (!value) return 'never';
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return '1d ago';
  return `${days}d ago`;
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();

  const params = await searchParams;
  const saved = typeof params.saved === 'string' ? params.saved : null;
  const error = typeof params.error === 'string' ? params.error : null;
  const notice = typeof params.notice === 'string' ? params.notice : null;

  const [tenants, audit, pending] = await Promise.all([
    db().query<Row>(
      `SELECT t.tenant_key, t.owner_email, t.display_name,
              t.override_competitors, t.override_catalogue_rows, t.floor_margin_pct,
              COALESCE(s.product, 'pricelens') AS product,
              COALESCE(s.plan, 'starter') AS plan,
              COALESCE(s.status, 'trialing') AS status,
              s.trial_ends_at,
              (SELECT count(*) FROM price_observation p WHERE p.tenant_key = t.tenant_key) AS observations,
              (SELECT max(e.created_at) FROM web_email_event e WHERE e.tenant_key = t.tenant_key AND e.kind = 'open') AS last_open,
              (SELECT max(e.created_at) FROM web_email_event e WHERE e.tenant_key = t.tenant_key AND e.kind = 'click') AS last_click,
              (SELECT count(*) FROM web_email_event e WHERE e.tenant_key = t.tenant_key AND e.kind = 'open' AND e.created_at > now() - interval '7 days') AS opens_7d,
              (SELECT count(*) FROM web_email_event e WHERE e.tenant_key = t.tenant_key AND e.kind = 'click' AND e.created_at > now() - interval '7 days') AS clicks_7d
         FROM web_tenant t
         LEFT JOIN web_subscription s ON s.tenant_key = t.tenant_key
        ORDER BY t.created_at`,
    ),
    db().query<{ admin_email: string; tenant_key: string; action: string; created_at: Date }>(
      `SELECT admin_email, tenant_key, action, created_at FROM admin_audit ORDER BY created_at DESC LIMIT 15`,
    ),
    db().query<PaymentRow>(
      `SELECT reference, tenant_key, product, plan, amount_usd, created_at
         FROM web_payment_request WHERE status = 'pending' ORDER BY created_at ASC`,
    ),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Admin</h1>
        <p className="mt-1 text-sm text-ink/60">
          Operator surface. Every write is recorded in the audit log at the bottom.
        </p>
      </div>

      {(saved || notice) ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice ?? `Saved ${saved}.`}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      ) : null}

      <section className="rounded-xl border border-line bg-card p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Add user</h2>
        <p className="mt-0.5 text-xs text-ink/60">
          Creates a tenant and its subscription. The tenant key is derived from the email.
        </p>
        <form action={createTenant} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
            Email
            <input name="ownerEmail" type="email" required className={`${INPUT} w-full sm:w-56`} />
          </label>
          <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
            Display name
            <input name="displayName" className={`${INPUT} w-full sm:w-40`} />
          </label>
          <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
            Product
            <select name="product" defaultValue="pricelens" className={INPUT}>
              {PRODUCT_ORDER.map((id) => (
                <option key={id} value={id}>
                  {PRODUCTS[id].name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
            Plan
            <select name="plan" defaultValue="starter" className={INPUT}>
              {PLAN_ORDER.map((id) => (
                <option key={id} value={id}>
                  {PLANS[id].name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
            Status
            <select name="status" defaultValue="trialing" className={INPUT}>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={PRIMARY}>
            Create user
          </button>
        </form>
      </section>

      {pending.rows.length > 0 ? (
        <section className="rounded-xl border border-line bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Bank transfers waiting</h2>
          <p className="mt-0.5 text-xs text-ink/60">
            Mark one paid once the money lands. It starts a paid period for that tenant.
          </p>
          <div className="mt-4 space-y-3">
            {pending.rows.map((row) => (
              <div
                key={row.reference}
                className="flex flex-wrap items-end gap-3 rounded-lg border border-line p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{row.reference}</p>
                  <p className="text-xs text-ink/60">
                    {row.tenant_key} &middot;{' '}
                    {PRODUCTS[row.product as keyof typeof PRODUCTS]?.name ?? row.product}{' '}
                    {row.plan} &middot; ${Number(row.amount_usd)}
                  </p>
                </div>
                <form action={resolvePaymentRequest} className="flex items-end gap-2">
                  <input type="hidden" name="reference" value={row.reference} />
                  <input type="hidden" name="decision" value="activate" />
                  <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                    Days
                    <input name="days" defaultValue="30" className={`${INPUT} w-full sm:w-20`} />
                  </label>
                  <button type="submit" className={PRIMARY}>
                    Mark paid and activate
                  </button>
                </form>
                <form action={resolvePaymentRequest}>
                  <input type="hidden" name="reference" value={row.reference} />
                  <input type="hidden" name="decision" value="dismiss" />
                  <button type="submit" className={BTN}>
                    Dismiss
                  </button>
                </form>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        {tenants.rows.map((row) => {
          const status = effectiveStatus(row.status, row.trial_ends_at ? row.trial_ends_at.toISOString() : null);
          const limits = resolveLimits(planOf(row.plan), {
            competitors: row.override_competitors,
            catalogueRows: row.override_catalogue_rows,
          });

          return (
            <div key={row.tenant_key} className="rounded-xl border border-line bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{row.display_name ?? row.tenant_key}</p>
                  <p className="text-xs text-ink/60">
                    {row.owner_email} · {row.tenant_key} · {PRODUCTS[row.product as keyof typeof PRODUCTS]?.name ?? 'PriceLens'} · {Number(row.observations)} price observations
                  </p>
                  <p className="mt-1 text-xs text-ink/45">
                    Limits: {limits.competitors} competitor pages, {limits.catalogueRows} catalogue rows
                  </p>
                  <p className="mt-1 text-xs text-ink/45">
                    Engagement: {Number(row.opens_7d)} open(s), {Number(row.clicks_7d)} click(s) in
                    7 days · last open {ago(row.last_open)} · last click {ago(row.last_click)}
                  </p>
                </div>
                <span className="rounded-full bg-ink/5 px-2.5 py-1 text-xs font-medium text-ink/80">
                  {statusLabel(status)}
                  {status === 'trialing'
                    ? ` · ${daysLeft(row.trial_ends_at ? row.trial_ends_at.toISOString() : null)}d left`
                    : ''}
                </span>
              </div>

              <form action={updateTenant} className="mt-4 flex flex-wrap items-end gap-3">
                <input type="hidden" name="tenantKey" value={row.tenant_key} />

                <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                  Display name
                  <input name="displayName" defaultValue={row.display_name ?? ''} className={`${INPUT} w-full sm:w-44`} />
                </label>

                <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                  Owner email
                  <input name="ownerEmail" defaultValue={row.owner_email} className={`${INPUT} w-full sm:w-56`} />
                </label>

                <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                  Product
                  <select name="product" defaultValue={row.product} className={INPUT}>
                    {PRODUCT_ORDER.map((id) => (
                      <option key={id} value={id}>{PRODUCTS[id].name}</option>
                    ))}
                  </select>
                </label>

                <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                  Plan
                  <select name="plan" defaultValue={row.plan} className={INPUT}>
                    {PLAN_ORDER.map((id) => (
                      <option key={id} value={id}>
                        {PLANS[id].name} · ${PLANS[id].priceUsd}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                  Subscription status
                  <select name="status" defaultValue={row.status} className={INPUT}>
                    {STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-ink/45">
                    Shown as: {status}
                    {row.status !== status ? ` (saved: ${row.status})` : ''}
                  </span>
                </label>

                <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                  Override competitors
                  <input
                    name="overrideCompetitors"
                    defaultValue={row.override_competitors ?? ''}
                    placeholder="plan default"
                    className={`${INPUT} w-full sm:w-28`}
                  />
                </label>

                <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                  Floor margin %
                  <input
                    name="floorMarginPct"
                    defaultValue={row.floor_margin_pct ?? ''}
                    placeholder="none"
                    className={`${INPUT} w-full sm:w-24`}
                  />
                </label>

                <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                  Override rows
                  <input
                    name="overrideCatalogueRows"
                    defaultValue={row.override_catalogue_rows ?? ''}
                    placeholder="plan default"
                    className={`${INPUT} w-full sm:w-28`}
                  />
                </label>

                <button type="submit" className={PRIMARY}>
                  Save
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
                <form action={runTenantNow}>
                  <input type="hidden" name="tenantKey" value={row.tenant_key} />
                  <button type="submit" className={BTN}>
                    Run now
                  </button>
                </form>

                <form action={runTenantNow}>
                  <input type="hidden" name="tenantKey" value={row.tenant_key} />
                  <input type="hidden" name="deliver" value="1" />
                  <button type="submit" className={BTN}>
                    Resend brief
                  </button>
                </form>

                <form action={activateTenant} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="tenantKey" value={row.tenant_key} />
                  <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                    Product
                    <select name="product" defaultValue={row.product} className={INPUT}>
                      {PRODUCT_ORDER.map((id) => (
                        <option key={id} value={id}>
                          {PRODUCTS[id].name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                    Plan
                    <select name="plan" defaultValue={row.plan} className={INPUT}>
                      {PLAN_ORDER.map((id) => (
                        <option key={id} value={id}>
                          {PLANS[id].name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                    Days
                    <input name="days" defaultValue="30" className={`${INPUT} w-full sm:w-20`} />
                  </label>
                  <button type="submit" className={BTN}>
                    Activate paid plan
                  </button>
                </form>

                <form action={deleteTenant} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="tenantKey" value={row.tenant_key} />
                  <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                    Reason
                    <input name="reason" className={`${INPUT} w-full sm:w-48`} placeholder="why this is being deleted" />
                  </label>
                  <label className="flex w-full flex-col gap-1 text-xs text-ink/60 sm:w-auto">
                    Type {row.tenant_key}
                    <input name="confirm" className={`${INPUT} w-full sm:w-40`} placeholder={row.tenant_key} />
                  </label>
                  <button type="submit" className={DANGER}>
                    Delete
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-xl border border-line bg-card">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-sm font-semibold">Audit log</h2>
          <p className="mt-0.5 text-xs text-ink/60">Last 15 actions, newest first</p>
        </div>
        {audit.rows.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ink/60">No admin actions yet.</p>
        ) : (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <tbody className="divide-y divide-line">
              {audit.rows.map((entry, index) => (
                <tr key={`${entry.tenant_key}-${index}`}>
                  <td className="px-5 py-2.5 font-medium">{entry.action}</td>
                  <td className="px-5 py-2.5 text-ink/70">{entry.tenant_key}</td>
                  <td className="px-5 py-2.5 text-ink/60">{entry.admin_email}</td>
                  <td className="px-5 py-2.5 text-right text-xs text-ink/45">
                    {new Date(entry.created_at).toLocaleString('en-GB', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
