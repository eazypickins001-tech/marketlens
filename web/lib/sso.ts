/**
 * Single sign-on token for the SEO product.
 *
 * MarketLens signs the address it already authenticated; OpenSEO verifies the
 * same HMAC and creates its own session. The token lives two minutes and is
 * useless for anything else, so it is safe to put in a URL.
 */

import { createHmac } from 'node:crypto';

const TTL_SECONDS = 120;

export function seoBaseUrl(): string {
  return (process.env.SEO_BASE_URL ?? 'https://seo.getajira.online').replace(/\/+$/, '');
}

export function ssoConfigured(): boolean {
  const secret = process.env.SEO_SSO_SECRET;
  return Boolean(secret) && (secret as string).length >= 32;
}

export function mintSeoToken(email: string, now: number = Date.now()): string | null {
  const secret = process.env.SEO_SSO_SECRET;
  if (!secret || secret.length < 32) return null;

  const payload = JSON.stringify({
    email: email.trim().toLowerCase(),
    exp: Math.floor(now / 1000) + TTL_SECONDS,
  });
  const body = Buffer.from(payload, 'utf8').toString('base64url');
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  return `${body}.${signature}`;
}
