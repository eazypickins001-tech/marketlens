/**
 * Stripe integration without the SDK.
 *
 * Two parts:
 *   createCheckoutSession  - form-encoded POST to Stripe
 *   verifyStripeSignature  - HMAC verification for the webhook
 *
 * The verifier is pure so it can be tested exactly, which matters: getting the
 * signed payload wrong means either rejecting real events or trusting forged ones.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

import type { PlanId } from './plans';

const API = 'https://api.stripe.com/v1';

export interface CheckoutArgs {
  secretKey: string;
  priceId: string;
  plan: PlanId;
  product: string;
  tenantKey: string;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
  fetchImpl?: typeof fetch;
}

export interface CheckoutResult {
  ok: boolean;
  url?: string;
  reason?: string;
}

export async function createCheckoutSession(args: CheckoutArgs): Promise<CheckoutResult> {
  if (!args.secretKey) return { ok: false, reason: 'STRIPE_SECRET_KEY is not set' };
  if (!args.priceId) return { ok: false, reason: 'no Stripe price id configured for this plan' };

  const form = new URLSearchParams();
  form.set('mode', 'subscription');
  form.set('line_items[0][price]', args.priceId);
  form.set('line_items[0][quantity]', '1');
  form.set('success_url', args.successUrl);
  form.set('cancel_url', args.cancelUrl);
  form.set('client_reference_id', args.tenantKey);
  form.set('customer_email', args.customerEmail);
  form.set('metadata[tenant_key]', args.tenantKey);
  form.set('metadata[plan]', args.plan);
  form.set('metadata[product]', args.product);
  form.set('subscription_data[metadata][tenant_key]', args.tenantKey);
  form.set('subscription_data[metadata][plan]', args.plan);
  form.set('subscription_data[metadata][product]', args.product);
  form.set('allow_promotion_codes', 'true');

  const doFetch = args.fetchImpl ?? fetch;

  try {
    const response = await doFetch(`${API}/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${args.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    const body = (await response.json().catch(() => ({}))) as { url?: string; error?: { message?: string } };
    if (!response.ok || !body.url) {
      return { ok: false, reason: body.error?.message ?? `Stripe returned ${response.status}` };
    }
    return { ok: true, url: body.url };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Stripe sends `t=<unix>,v1=<hex>`; the signed payload is `<t>.<raw body>`.
 * Several v1 values may be present during a secret rotation, so any match wins.
 */
export function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
): boolean {
  if (!header || !secret) return false;

  const parts = header.split(',');
  const timestamp = parts.find((part) => part.trim().startsWith('t='))?.split('=')[1];
  if (!timestamp) return false;

  const timestampNumber = Number(timestamp);
  if (!Number.isFinite(timestampNumber)) return false;
  if (Math.abs(nowSeconds - timestampNumber) > toleranceSeconds) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
  const candidates = parts
    .filter((part) => part.trim().startsWith('v1='))
    .map((part) => part.trim().slice(3))
    .filter(Boolean);

  for (const candidate of candidates) {
    const given = Buffer.from(candidate, 'utf8');
    const want = Buffer.from(expected, 'utf8');
    if (given.length === want.length && timingSafeEqual(given, want)) return true;
  }
  return false;
}
