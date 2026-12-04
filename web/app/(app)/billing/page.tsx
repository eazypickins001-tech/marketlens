export const dynamic = 'force-dynamic';

import { requireSession } from '@/lib/guard';
import { TRIAL_DAYS, canUseProduct, daysLeft, statusLabel } from '@/lib/plans';
import {
  PRODUCTS,
  PRODUCT_ORDER,
  PRODUCT_PLANS,
  TIER_ORDER,
  bundleDiscountPct,
  formatLimit,
  type ProductId,
  type Tier,
} from '@/lib/products';
import { bankConfigured, bankDetails } from '@/lib/bank';
import { getOrStartSubscription } from '@/lib/subscription';
import { startBankTransfer, startCheckout, startPaystackCheckout } from './actions';

const TONE: Record<string, string> = {
  Trial: 'border-brand-ink/25 bg-brand-soft text-ink',
  Active: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  'Payment overdue': 'border-amber-300 bg-amber-50 text-amber-900',
  Canceled: 'border-line bg-ink/5 text-ink/70',
  Expired: 'border-rose-300 bg-rose-50 text-rose-900',
};

const TIER_LABEL: Record<Tier, string> = { starter: 'Starter', growth: 'Growth', agency: 'Agency' };

function priceKey(prefix: string, product: ProductId, tier: Tier): string {
  return `${prefix}_${product.toUpperCase()}_${tier.toUpperCase()}`;
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const error = typeof params.error === 'string' ? params.error : null;
  const status = typeof params.status === 'string' ? params.status : null;
  const transfer = typeof params.transfer === 'string' ? params.transfer : null;

  const { tenantKey } = await requireSession();
  const subscription = await getOrStartSubscription(tenantKey);
  const label = statusLabel(subscription.status);
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  const testMode =
    (process.env.STRIPE_SECRET_KEY ?? '').startsWith('sk_test_') ||
    (process.env.PAYSTACK_SECRET_KEY ?? '').startsWith('sk_test_');
  const paystackConfigured = Boolean(process.env.PAYSTACK_SECRET_KEY);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Billing</h1>
        <p className="mt-1 text-sm text-ink/60">
          Three products, one account. Each is monthly and includes its own limits.
        </p>
      </div>

      {status === 'success' ? (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Payment received. Your plan updates as soon as the provider confirms it, usually within a minute.
        </div>
      ) : null}
      {status === 'cancelled' ? (
        <div className="rounded-lg border border-line bg-ink/5 px-4 py-3 text-sm text-ink/70">
          Checkout cancelled. Nothing was charged.
        </div>
      ) : null}
      {error ? (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      ) : null}

      {transfer ? (
        <section className="rounded-xl border border-line bg-card p-4 sm:p-5">
          <h2 className="text-base font-semibold">Bank transfer</h2>
          <p className="mt-1 text-sm text-ink/70">
            Your reference is <code className="rounded bg-ink/5 px-1.5 py-0.5 text-xs">{transfer}</code>.
            Pay the plan amount and reply to any brief email with that reference. We activate within one
            working day.
          </p>
          {bankConfigured() ? (
            <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink/50">Bank</dt>
                <dd>{bankDetails().bankName}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">Account name</dt>
                <dd>{bankDetails().accountName}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink/50">Account number</dt>
                <dd className="font-mono">{bankDetails().accountNumber}</dd>
              </div>
              {bankDetails().branch ? (
                <div>
                  <dt className="text-xs text-ink/50">Branch</dt>
                  <dd>{bankDetails().branch}</dd>
                </div>
              ) : null}
              {bankDetails().swift ? (
                <div>
                  <dt className="text-xs text-ink/50">SWIFT</dt>
                  <dd className="font-mono">{bankDetails().swift}</dd>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Bank details are not set yet. Reply to any brief email and we will send them with your
              reference.
            </p>
          )}
        </section>
      ) : null}

      {testMode ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Test mode. Payments use test keys and no real money moves. Live keys are stored and can be
          switched when you are ready.
        </div>
      ) : null}

      <section className={`rounded-xl border px-5 py-4 ${TONE[label] ?? TONE.Canceled}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide opacity-70">Current</p>
            <p className="mt-1 break-words text-base font-semibold sm:text-lg">
              {PRODUCTS[subscription.product].name} · {TIER_LABEL[subscription.plan]} · $
              {PRODUCT_PLANS[subscription.product][subscription.plan].priceUsd}/month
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
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your access has ended. Choose a plan to keep your price history and resume the weekly brief.
        </div>
      ) : null}

      {!stripeConfigured ? (
        <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink/70">
          Card payments are not connected yet. Nothing will be charged until the Stripe keys are set.
        </div>
      ) : null}

      {PRODUCT_ORDER.map((product) => (
        <section key={product} className="space-y-3">
          <div>
            <h2 className="text-base font-semibold">{PRODUCTS[product].name}</h2>
            <p className="text-sm text-ink/60">
              {PRODUCTS[product].blurb}
              {product === 'bundle' ? ` Saves ${bundleDiscountPct('growth')}% against buying both at Growth.` : ''}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TIER_ORDER.map((tier) => {
              const plan = PRODUCT_PLANS[product][tier];
              const isCurrent = subscription.product === product && subscription.plan === tier;
              const stripePrice = process.env[priceKey('STRIPE_PRICE', product, tier)];
              const paystackPlan = process.env[priceKey('PAYSTACK_PLAN', product, tier)];
              const canBuyStripe = stripeConfigured && Boolean(stripePrice);

              return (
                <div
                  key={tier}
                  className={`flex flex-col rounded-xl border bg-card p-4 sm:p-5 ${
                    isCurrent ? 'border-brand ring-1 ring-brand/30' : 'border-line'
                  }`}
                >
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-sm font-semibold">{TIER_LABEL[tier]}</h3>
                    {isCurrent ? (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-ink">
                        Current
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-3 text-2xl font-semibold tabular-nums">
                    ${plan.priceUsd}
                    <span className="text-sm font-normal text-ink/50">/mo</span>
                  </p>
                  <p className="mt-2 text-sm text-ink/60">{formatLimit(plan)}</p>

                  <form action={startCheckout} className="mt-5">
                    <input type="hidden" name="product" value={product} />
                    <input type="hidden" name="tier" value={tier} />
                    <button
                      type="submit"
                      disabled={!canBuyStripe || isCurrent}
                      className="w-full rounded-lg bg-brand px-3 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/45"
                    >
                      {isCurrent ? 'Current plan' : canBuyStripe ? `Choose ${TIER_LABEL[tier]}` : 'Not available yet'}
                    </button>
                  </form>

                  {paystackConfigured && paystackPlan ? (
                    <form action={startPaystackCheckout} className="mt-2">
                      <input type="hidden" name="product" value={product} />
                      <input type="hidden" name="tier" value={tier} />
                      <button
                        type="submit"
                        disabled={isCurrent}
                        className="w-full rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink/80 hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Pay locally with Paystack
                      </button>
                    </form>
                  ) : null}

                  <form action={startBankTransfer} className="mt-2">
                    <input type="hidden" name="product" value={product} />
                    <input type="hidden" name="tier" value={tier} />
                    <button
                      type="submit"
                      disabled={isCurrent}
                      className="w-full rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink/80 hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Pay by bank transfer
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <p className="text-xs text-ink/45">
        Amounts are in US dollars. Local payment options can be arranged by replying to any brief email.
      </p>
    </div>
  );
}
