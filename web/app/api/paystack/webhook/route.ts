/**
 * Paystack webhook.
 *
 * Same pattern as the Stripe route: refuse to run until billing is genuinely
 * configured, verify HMAC-SHA512 over the raw body, then update the tenant.
 */

import { NextResponse } from 'next/server';

import { planOf } from '@/lib/plans';
import { isProductId } from '@/lib/products';
import { verifyPaystackSignature } from '@/lib/paystack';
import { activateSubscription, applyPaystackUpdate } from '@/lib/subscription';

export const dynamic = 'force-dynamic';

const PLACEHOLDER_SECRETS = new Set(['sk_test_paystack_secret']);

function configured(): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  return Boolean(secret) && !PLACEHOLDER_SECRETS.has(secret as string);
}

interface PaystackEvent {
  event?: string;
  data?: Record<string, unknown>;
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!configured()) {
    return NextResponse.json({ error: 'billing is not configured' }, { status: 503 });
  }

  const raw = await request.text();
  const secret = process.env.PAYSTACK_SECRET_KEY as string;

  if (!verifyPaystackSignature(raw, request.headers.get('x-paystack-signature'), secret)) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 400 });
  }

  let event: PaystackEvent;
  try {
    event = JSON.parse(raw) as PaystackEvent;
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const data = event.data ?? {};
  const metadata = (data['metadata'] ?? {}) as Record<string, unknown>;
  const type = event.event ?? '';

  try {
    if (type === 'charge.success' || type === 'subscription.create') {
      const tenantKey = String(metadata['tenant_key'] ?? data['client_reference_id'] ?? '');
      const plan = planOf(String(metadata['plan'] ?? 'starter')).id;
      const product = isProductId(String(metadata['product'] ?? '')) ? String(metadata['product']) : 'pricelens';
      const subscriptionCode = data['subscription_code'] ?? data['subscription'] ?? data['reference'];

      if (tenantKey) {
        await activateSubscription({
          tenantKey,
          product: product as 'pricelens' | 'ranklens' | 'bundle',
          plan,
          provider: 'paystack',
          externalId: subscriptionCode ? String(subscriptionCode) : null,
          customerId: data['customer_code'] ? String(data['customer_code']) : null,
        });
      }
    } else if (type === 'subscription.not_enabled' || type === 'invoice.payment_failed') {
      const code = data['subscription_code'] ?? data['subscription'];
      if (code) await applyPaystackUpdate(String(code), 'past_due');
    } else if (type === 'subscription.disable') {
      const code = data['subscription_code'] ?? data['subscription'];
      if (code) await applyPaystackUpdate(String(code), 'canceled');
    }
  } catch (error) {
    console.error('paystack webhook handler failed', error);
    return NextResponse.json({ error: 'handler failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
