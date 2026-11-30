/**
 * Stripe webhook.
 *
 * The body is read as raw text because the signature is computed over the exact
 * bytes Stripe sent. Parsing first would change whitespace and break every event.
 */

import { NextResponse } from 'next/server';

import { planOf } from '@/lib/plans';
import { isProductId } from '@/lib/products';
import { verifyStripeSignature } from '@/lib/stripe';
import { activateSubscription, applyStripeUpdate } from '@/lib/subscription';

export const dynamic = 'force-dynamic';

interface StripeEvent {
  id?: string;
  type?: string;
  data?: { object?: Record<string, unknown> };
}

const PLACEHOLDER_SECRETS = new Set(['whsec_test_local_only', 'whsec_test_secret']);

function billingConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY;
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !secret) return false;
  // A known placeholder is as good as no secret at all.
  return !PLACEHOLDER_SECRETS.has(secret);
}

export async function POST(request: Request): Promise<NextResponse> {
  // Refuse to accept anything until billing is genuinely configured. Without
  // this, a public endpoint signed with a placeholder secret would let anyone
  // grant themselves a paid plan.
  if (!billingConfigured()) {
    return NextResponse.json({ error: 'billing is not configured' }, { status: 503 });
  }

  const raw = await request.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET as string;

  if (!verifyStripeSignature(raw, request.headers.get('stripe-signature'), secret)) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 400 });
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(raw) as StripeEvent;
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const object = event.data?.object ?? {};
  const metadata = (object['metadata'] ?? {}) as Record<string, unknown>;
  const type = event.type ?? '';

  try {
    if (type === 'checkout.session.completed') {
      const tenantKey = String(object['client_reference_id'] ?? metadata['tenant_key'] ?? '');
      const plan = planOf(String(metadata['plan'] ?? 'starter')).id;
      const product = isProductId(String(metadata['product'] ?? '')) ? String(metadata['product']) : 'pricelens';
      const customer = object['customer'];
      const subscription = object['subscription'];

      if (tenantKey) {
        await activateSubscription({
          tenantKey,
          product: product as 'pricelens' | 'ranklens' | 'bundle',
          plan,
          provider: 'stripe',
          externalId: subscription ? String(subscription) : null,
          customerId: customer ? String(customer) : null,
          stripeSubscriptionId: subscription ? String(subscription) : null,
        });
      }
    } else if (
      type === 'customer.subscription.updated' ||
      type === 'customer.subscription.deleted'
    ) {
      const id = object['id'] ? String(object['id']) : '';
      const periodEnd = object['current_period_end'];

      if (id) {
        await applyStripeUpdate({
          stripeSubscriptionId: id,
          stripeStatus: type === 'customer.subscription.deleted' ? 'canceled' : String(object['status'] ?? 'past_due'),
          currentPeriodEnd: typeof periodEnd === 'number' ? periodEnd : null,
        });
      }
    }
  } catch (error) {
    console.error('stripe webhook handler failed', error);
    return NextResponse.json({ error: 'handler failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
