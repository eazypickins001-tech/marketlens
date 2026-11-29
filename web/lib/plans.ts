/**
 * Plans and limits.
 *
 * Pure data and arithmetic only, so the rules can be unit-tested without a
 * database or Stripe. Prices are the list prices from docs/MARKETING.md and are
 * reported at list in MRR, per ADR-013.
 */

export type PlanId = 'starter' | 'growth' | 'agency';

export interface Plan {
  id: PlanId;
  name: string;
  priceUsd: number;
  competitors: number;
  catalogueRows: number;
  blurb: string;
}

export const PLANS: Record<PlanId, Plan> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    priceUsd: 19,
    competitors: 5,
    catalogueRows: 50,
    blurb: 'One shop, a handful of rivals, the weekly brief.',
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    priceUsd: 49,
    competitors: 20,
    catalogueRows: 500,
    blurb: 'More rivals and a bigger catalogue, same weekly email.',
  },
  agency: {
    id: 'agency',
    name: 'Agency',
    priceUsd: 99,
    competitors: 100,
    catalogueRows: 2000,
    blurb: 'For people running several stores.',
  },
};

export const PLAN_ORDER: PlanId[] = ['starter', 'growth', 'agency'];

export function planOf(id: string | null | undefined): Plan {
  if (id === 'growth' || id === 'agency' || id === 'starter') return PLANS[id];
  return PLANS.starter;
}

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'expired';

export const TRIAL_DAYS = 14;

/**
 * A trial that has run out is `expired`, not `trialing`. Computed on read so a
 * missed cron job cannot leave someone on a free plan forever.
 */
export function effectiveStatus(
  status: string,
  trialEndsAt: string | null,
  now: number = Date.now(),
): SubscriptionStatus {
  if (status === 'trialing') {
    if (!trialEndsAt) return 'trialing';
    return new Date(trialEndsAt).getTime() > now ? 'trialing' : 'expired';
  }
  if (status === 'active' || status === 'past_due' || status === 'canceled') return status;
  return 'expired';
}

export function daysLeft(endsAt: string | null, now: number = Date.now()): number {
  if (!endsAt) return 0;
  const ms = new Date(endsAt).getTime() - now;
  return ms <= 0 ? 0 : Math.ceil(ms / 86_400_000);
}

/** Only these states may create new work. */
export function canUseProduct(status: SubscriptionStatus): boolean {
  return status === 'trialing' || status === 'active';
}

export function statusLabel(status: SubscriptionStatus): string {
  switch (status) {
    case 'trialing':
      return 'Trial';
    case 'active':
      return 'Active';
    case 'past_due':
      return 'Payment overdue';
    case 'canceled':
      return 'Canceled';
    default:
      return 'Expired';
  }
}
