'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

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
  const headerList = await headers();
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host') ?? 'localhost:3100';
  const proto = headerList.get('x-forwarded-proto') ?? 'http';
  return `${proto}://${host}`;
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

