/**
 * Subscription state for a tenant.
 *
 * The DB stores Stripe's raw status; the *effective* status is computed on read
 * (see plans.ts) so an expired trial cannot linger because a cron did not run.
 */

import { db, ensureTables } from './db';
import { isProductId, type ProductId } from './products';
import {
  TRIAL_DAYS,
  effectiveStatus,
  planOf,
  type PlanId,
  type SubscriptionStatus,
} from './plans';

export interface Subscription {
  tenantKey: string;
  product: ProductId;
  plan: PlanId;
  rawStatus: string;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  periodEnd: string | null;
  stripeCustomerId: string | null;
}

interface Row {
  tenant_key: string;
  product: string;
  plan: string;
  status: string;
  trial_ends_at: Date | null;
  current_period_end: Date | null;
  stripe_customer_id: string | null;
}

function iso(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function map(row: Row, now: number): Subscription {
  return {
    tenantKey: row.tenant_key,
    product: isProductId(row.product) ? row.product : 'pricelens',
    plan: planOf(row.plan).id,
    rawStatus: row.status,
    status: effectiveStatus(row.status, iso(row.trial_ends_at), now),
    trialEndsAt: iso(row.trial_ends_at),
    periodEnd: iso(row.current_period_end),
    stripeCustomerId: row.stripe_customer_id,
  };
}

/** Reads the subscription, starting a trial on first access. */
export async function getOrStartSubscription(
  tenantKey: string,
  now: number = Date.now(),
): Promise<Subscription> {
  await ensureTables();

  const existing = await db().query<Row>(
    `SELECT tenant_key, product, plan, status, trial_ends_at, current_period_end, stripe_customer_id
       FROM web_subscription WHERE tenant_key = $1`,
    [tenantKey],
  );
  if (existing.rows[0]) return map(existing.rows[0], now);

  const trialEnds = new Date(now + TRIAL_DAYS * 86_400_000).toISOString();
  await db().query(
    `INSERT INTO web_subscription (tenant_key, plan, status, trial_ends_at)
     VALUES ($1, 'starter', 'trialing', $2)
     ON CONFLICT (tenant_key) DO NOTHING`,
    [tenantKey, trialEnds],
  );

  const created = await db().query<Row>(
    `SELECT tenant_key, product, plan, status, trial_ends_at, current_period_end, stripe_customer_id
       FROM web_subscription WHERE tenant_key = $1`,
    [tenantKey],
  );
  return map(created.rows[0] as Row, now);
}

export type Provider = 'stripe' | 'paystack';

export interface Activation {
  tenantKey: string;
  product: ProductId;
  plan: PlanId;
  provider: Provider;
  /** Stripe subscription id, or Paystack subscription code. */
  externalId: string | null;
  customerId: string | null;
  stripeSubscriptionId?: string | null;
}

export async function activateSubscription(activation: Activation): Promise<void> {
  await ensureTables();
  await db().query(
    `INSERT INTO web_subscription
       (tenant_key, plan, status, trial_ends_at, provider, external_id,
        stripe_customer_id, stripe_subscription_id, updated_at, product)
     VALUES ($1, $2, 'active', NULL, $3, $4, $5, $6, now(), $7)
     ON CONFLICT (tenant_key) DO UPDATE
       SET plan = EXCLUDED.plan,
           status = 'active',
           trial_ends_at = NULL,
           provider = EXCLUDED.provider,
           external_id = COALESCE(EXCLUDED.external_id, web_subscription.external_id),
           stripe_customer_id = COALESCE(EXCLUDED.stripe_customer_id, web_subscription.stripe_customer_id),
           stripe_subscription_id = COALESCE(EXCLUDED.stripe_subscription_id, web_subscription.stripe_subscription_id),
           product = EXCLUDED.product,
           updated_at = now()`,
    [
      activation.tenantKey,
      activation.plan,
      activation.provider,
      activation.externalId,
      activation.customerId,
      activation.stripeSubscriptionId ?? null,
      activation.product,
    ],
  );
}

/** Applied from Paystack subscription events, matched on our stored code. */
export async function applyPaystackUpdate(externalId: string, status: string): Promise<boolean> {
  await ensureTables();
  const result = await db().query(
    `UPDATE web_subscription
        SET status = $2, updated_at = now()
      WHERE provider = 'paystack' AND external_id = $1`,
    [externalId, status],
  );
  return (result.rowCount ?? 0) > 0;
}

const STRIPE_STATUS: Record<string, string> = {
  active: 'active',
  trialing: 'trialing',
  past_due: 'past_due',
  canceled: 'canceled',
  unpaid: 'canceled',
  incomplete: 'past_due',
  incomplete_expired: 'canceled',
  paused: 'past_due',
};

export interface SubscriptionUpdate {
  stripeSubscriptionId: string;
  stripeStatus: string;
  currentPeriodEnd: number | null;
}

/** Applied from `customer.subscription.*`. Returns false when nothing matched. */
export async function applyStripeUpdate(update: SubscriptionUpdate): Promise<boolean> {
  await ensureTables();
  const status = STRIPE_STATUS[update.stripeStatus] ?? 'past_due';
  const periodEnd = update.currentPeriodEnd ? new Date(update.currentPeriodEnd * 1000) : null;

  const result = await db().query(
    `UPDATE web_subscription
        SET status = $2, current_period_end = $3, updated_at = now()
      WHERE stripe_subscription_id = $1`,
    [update.stripeSubscriptionId, status, periodEnd],
  );

  return (result.rowCount ?? 0) > 0;
}
