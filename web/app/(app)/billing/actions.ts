'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { requireSession } from '@/lib/guard';
import { planOf, type PlanId } from '@/lib/plans';
import { createCheckoutSession } from '@/lib/stripe';

const PRICE_ENV: Record<PlanId, string> = {
  starter: 'STRIPE_PRICE_STARTER',
  growth: 'STRIPE_PRICE_GROWTH',
  agency: 'STRIPE_PRICE_AGENCY',
};

export async function startCheckout(formData: FormData): Promise<void> {
  const { tenantKey, email } = await requireSession();

  const requested = String(formData.get('plan') ?? '');
  if (requested !== 'starter' && requested !== 'growth' && requested !== 'agency') {
    redirect('/billing?error=' + encodeURIComponent('Unknown plan.'));
  }

  const plan = planOf(requested);
  const headerList = await headers();
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host') ?? 'localhost:3100';
  const proto = headerList.get('x-forwarded-proto') ?? 'http';

  const result = await createCheckoutSession({
    secretKey: process.env.STRIPE_SECRET_KEY ?? '',
    priceId: process.env[PRICE_ENV[plan.id]] ?? '',
    plan: plan.id,
    tenantKey,
    customerEmail: email,
    successUrl: `${proto}://${host}/billing?status=success`,
    cancelUrl: `${proto}://${host}/billing?status=cancelled`,
  });

  if (!result.ok || !result.url) {
    redirect('/billing?error=' + encodeURIComponent(result.reason ?? 'Checkout could not start.'));
  }

  redirect(result.url);
}
