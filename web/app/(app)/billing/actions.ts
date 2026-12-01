'use server';

import { redirect } from 'next/navigation';

import { publicBaseUrl } from '@/lib/base-url';
import { db, ensureTables } from '@/lib/db';
import { requireSession } from '@/lib/guard';
import { initializeTransaction } from '@/lib/paystack';
import { PRODUCT_PLANS, isProductId, isTier, type ProductId, type Tier } from '@/lib/products';
import { createCheckoutSession } from '@/lib/stripe';

/** One Stripe price and one Paystack plan code per (product, tier). */
function envKey(prefix: string, product: ProductId, tier: Tier): string {
  return `${prefix}_${product.toUpperCase()}_${tier.toUpperCase()}`;
}

function readSelection(formData: FormData): { product: ProductId; tier: Tier } | null {
  const product = String(formData.get('product') ?? '');
  const tier = String(formData.get('tier') ?? '');
  if (!isProductId(product) || !isTier(tier)) return null;
  return { product, tier };
}

async function baseUrl(): Promise<string> {
  return publicBaseUrl();
}

export async function startCheckout(formData: FormData): Promise<void> {
  const { tenantKey, email } = await requireSession();

  const selection = readSelection(formData);
  if (!selection) {
    redirect('/billing?error=' + encodeURIComponent('Unknown plan.'));
  }
  const { product, tier } = selection;

  const base = await baseUrl();
  const result = await createCheckoutSession({
    secretKey: process.env.STRIPE_SECRET_KEY ?? '',
    priceId: process.env[envKey('STRIPE_PRICE', product, tier)] ?? '',
    product,
    plan: tier,
    tenantKey,
    customerEmail: email,
    successUrl: `${base}/billing?status=success`,
    cancelUrl: `${base}/billing?status=cancelled`,
  });

  if (!result.ok || !result.url) {
    redirect('/billing?error=' + encodeURIComponent(result.reason ?? 'Checkout could not start.'));
  }

  redirect(result.url);
}

export async function startPaystackCheckout(formData: FormData): Promise<void> {
  const { tenantKey, email } = await requireSession();

  const selection = readSelection(formData);
  if (!selection) {
    redirect('/billing?error=' + encodeURIComponent('Unknown plan.'));
  }
  const { product, tier } = selection;

  const base = await baseUrl();
  const result = await initializeTransaction({
    secretKey: process.env.PAYSTACK_SECRET_KEY ?? '',
    email,
    planCode: process.env[envKey('PAYSTACK_PLAN', product, tier)] ?? '',
    callbackUrl: `${base}/billing?status=success`,
    tenantKey,
    plan: tier,
    product,
  });

  if (!result.ok || !result.url) {
    redirect('/billing?error=' + encodeURIComponent(result.reason ?? 'Paystack could not start.'));
  }

  redirect(result.url);
}


/**
 * Bank transfer: the rail that works without a processor account. The request
 * is recorded and the operator is emailed; admin marks it paid to activate.
 */
export async function startBankTransfer(formData: FormData): Promise<void> {
  const { tenantKey, email } = await requireSession();

  const selection = readSelection(formData);
  if (!selection) {
    redirect('/billing?error=' + encodeURIComponent('Unknown plan.'));
  }
  const { product, tier } = selection;
  const plan = PRODUCT_PLANS[product][tier];

  await ensureTables();
  const reference = `ML-${tenantKey.slice(0, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

  await db().query(
    `INSERT INTO web_payment_request (tenant_key, product, plan, amount_usd, reference)
     VALUES ($1, $2, $3, $4, $5)`,
    [tenantKey, product, tier, plan.priceUsd, reference],
  );

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.BRIEF_MAIL_FROM;
  const inbox = process.env.MANAGED_INBOX ?? 'geraldnoria@gmail.com';
  const lines = [
    'Bank transfer requested',
    '',
    `Reference: ${reference}`,
    `Tenant: ${tenantKey}`,
    `Email: ${email}`,
    `Plan: ${product} ${tier} ($${plan.priceUsd}/month)`,
  ];

  if (apiKey && from) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [inbox],
        reply_to: email,
        subject: `Bank transfer: ${reference}`,
        text: lines.join('\n'),
      }),
    });
    if (!response.ok) {
      console.error(`[marketlens] bank transfer mail failed: ${response.status}`);
      console.log(`[marketlens] bank transfer request:\n${lines.join('\n')}`);
    }
  } else {
    console.log(`[marketlens] bank transfer request:\n${lines.join('\n')}`);
  }

  redirect(`/billing?transfer=${encodeURIComponent(reference)}`);
}