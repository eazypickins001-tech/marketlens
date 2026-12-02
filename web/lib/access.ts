/**
 * Product entitlements.
 *
 * A subscription buys one product or the bundle. During the trial both
 * products stay open so a shop can test the whole promise; once the trial ends
 * only what is paid for remains.
 */

import type { Subscription } from './subscription';

export type LockedProduct = 'pricelens' | 'ranklens';

export const TRIAL_COVERS_BOTH = true;

export function canAccess(subscription: Subscription, product: LockedProduct): boolean {
  if (subscription.status === 'trialing') return true;
  if (subscription.status !== 'active') return false;
  return subscription.product === product || subscription.product === 'bundle';
}

export function upgradeMessage(product: LockedProduct): string {
  const name = product === 'pricelens' ? 'PriceLens' : 'RankLens';
  return `${name} is not in your plan. Upgrade to ${name} or the bundle in Billing to keep using it.`;
}
