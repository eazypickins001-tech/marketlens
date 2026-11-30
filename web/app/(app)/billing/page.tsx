export const dynamic = 'force-dynamic';

import { requireSession } from '@/lib/guard';
import {
  PLANS,
  PLAN_ORDER,
  TRIAL_DAYS,
  canUseProduct,
  daysLeft,
  planOf,
  statusLabel,
  type PlanId,
} from '@/lib/plans';
import { getOrStartSubscription } from '@/lib/subscription';
import { startCheckout, startPaystackCheckout } from './actions';

const PAYSTACK_ENV: Record<PlanId, string> = {
  starter: 'PAYSTACK_PLAN_STARTER',
  growth: 'PAYSTACK_PLAN_GROWTH',
  agency: 'PAYSTACK_PLAN_AGENCY',
};

const PRICE_ENV: Record<PlanId, string> = {
  starter: 'STRIPE_PRICE_STARTER',
  growth: 'STRIPE_PRICE_GROWTH',
  agency: 'STRIPE_PRICE_AGENCY',
};

const TONE: Record<string, string> = {
  Trial: 'border-sky-200 bg-sky-50 text-sky-900',
  Active: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  'Payment overdue': 'border-amber-200 bg-amber-50 text-amber-900',
  Canceled: 'border-line bg-surface text-ink/80',
  Expired: 'border-rose-200 bg-rose-50 text-rose-900',
};

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = typeof params.error === 'string' ? params.error : null;
  const status = typeof params.status === 'string' ? params.status : null;

  const { tenantKey } = await requireSession();
  const subscription = await getOrStartSubscription(tenantKey);
  const current = planOf(subscription.plan);
  const label = statusLabel(subscription.status);
  const paymentsConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  const paystackConfigured = Boolean(process.env.PAYSTACK_SECRET_KEY);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Billing</h1>
        <p className="mt-1 text-sm text-ink/60">
          Plans are charged monthly. Changes take effect on the next collection.
        </p>
      </div>

      {status === 'success' ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Payment received. Your plan updates as soon as Stripe confirms it, usually within a minute.
        </div>
      ) : null}
      {status === 'cancelled' ? (
        <div className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink/80">
          Checkout cancelled. Nothing was charged.
        </div>
      ) : null}
      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <section className={`rounded-xl border px-5 py-4 ${TONE[label] ?? TONE.Canceled}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide opacity-70">Current plan</p>
            <p className="mt-1 text-lg font-semibold">
              {current.name} · ${current.priceUsd}/month
            </p>
            <p className="mt-1 text-sm opacity-80">
              {subscription.status === 'trialing'
                ? `${daysLeft(subscription.trialEndsAt)} of ${TRIAL_DAYS} trial days left`
                : subscription.status === 'active'
                  ? subscription.periodEnd
                    ? `Renews ${new Date(subscription.periodEnd).toLocaleDateString('en-GB', { dateStyle: 'medium' })}`
                    : 'Active'
                  : `${label}. New collections are paused.`}
            </p>
          </div>
          <span className="rounded-full bg-card/70 px-3 py-1 text-xs font-medium">{label}</span>
        </div>
      </section>

      {!canUseProduct(subscription.status) ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your access has ended. Choose a plan to keep your price history and resume the weekly brief.
        </div>
      ) : null}

      {!paymentsConfigured ? (
        <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink/70">
          Card payments are not connected yet. Nothing will be charged; we will enable checkout once
          the Stripe keys are set.
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id];
          const isCurrent = plan.id === subscription.plan;
          const configured = Boolean(process.env[PRICE_ENV[id]]);

          return (
            <div
              key={plan.id}
              className={`flex flex-col rounded-xl border bg-card p-5 ${
                isCurrent ? 'border-brand ring-1 ring-brand/20' : 'border-line'
              }`}
            >
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold">{plan.name}</h2>
                {isCurrent ? (
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-ink">
                    Current
                  </span>
                ) : null}
              </div>

              <p className="mt-3 text-2xl font-semibold tabular-nums">
                ${plan.priceUsd}
                <span className="text-sm font-normal text-ink/60">/mo</span>
              </p>
              <p className="mt-2 text-sm text-ink/70">{plan.blurb}</p>

              <ul className="mt-4 space-y-1 text-sm text-ink/70">
                <li>{plan.competitors} competitor pages</li>
                <li>{plan.catalogueRows.toLocaleString('en-US')} catalogue products</li>
                <li>Weekly brief by email</li>
              </ul>

              <form action={startCheckout} className="mt-5">
                <input type="hidden" name="plan" value={plan.id} />
                <button
                  type="submit"
                  disabled={!paymentsConfigured || !configured || isCurrent}
                  className="w-full rounded-lg bg-brand px-3 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/60"
                >
                  {isCurrent
                    ? 'Current plan'
                    : !paymentsConfigured || !configured
                      ? 'Not available yet'
                      : `Choose ${plan.name}`}
                </button>
              </form>

              {paystackConfigured && process.env[PAYSTACK_ENV[id]] ? (
                <form action={startPaystackCheckout} className="mt-2">
                  <input type="hidden" name="plan" value={plan.id} />
                  <button
                    type="submit"
                    disabled={isCurrent}
                    className="w-full rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink/80 hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Pay locally with Paystack
                  </button>
                </form>
              ) : null}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-ink/45">
        Amounts are in US dollars. Local payment options can be arranged by replying to any brief
        email.
      </p>
    </div>
  );
}
