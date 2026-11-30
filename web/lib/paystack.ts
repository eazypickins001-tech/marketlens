/**
 * Paystack: the local-currency rail alongside Stripe.
 *
 * Initialize returns an authorization URL; the customer pays there and Paystack
 * calls our webhook. Recurring billing uses a Plan code created in the Paystack
 * dashboard, so we never hold card data.
 *
 * Webhooks are signed with HMAC-SHA512 of the raw body using the secret key.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://api.paystack.co';

export interface InitializeArgs {
  secretKey: string;
  email: string;
  planCode: string;
  callbackUrl: string;
  tenantKey: string;
  plan: string;
  product: string;
  fetchImpl?: typeof fetch;
}

export interface InitializeResult {
  ok: boolean;
  url?: string;
  reference?: string;
  reason?: string;
}

export async function initializeTransaction(args: InitializeArgs): Promise<InitializeResult> {
  if (!args.secretKey) return { ok: false, reason: 'PAYSTACK_SECRET_KEY is not set' };
  if (!args.planCode) return { ok: false, reason: 'no Paystack plan code configured for this plan' };

  const doFetch = args.fetchImpl ?? fetch;

  try {
    const response = await doFetch(`${API}/transaction/initialize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${args.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: args.email,
        plan: args.planCode,
        callback_url: args.callbackUrl,
        metadata: { tenant_key: args.tenantKey, plan: args.plan, product: args.product },
      }),
    });

    const body = (await response.json().catch(() => ({}))) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; reference?: string };
    };

    if (!response.ok || !body.status || !body.data?.authorization_url) {
      return { ok: false, reason: body.message ?? `Paystack returned ${response.status}` };
    }

    return {
      ok: true,
      url: body.data.authorization_url,
      ...(body.data.reference ? { reference: body.data.reference } : {}),
    };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

/** Paystack signs the raw body with HMAC-SHA512 using the secret key. */
export function verifyPaystackSignature(payload: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;

  const expected = createHmac('sha512', secret).update(payload).digest('hex');
  const given = Buffer.from(header.trim(), 'utf8');
  const want = Buffer.from(expected, 'utf8');
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Paystack amounts are in the smallest unit (kobo, pesewa, cents). */
export function fromMinorUnits(amount: number | undefined | null): number | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;
  return amount / 100;
}
