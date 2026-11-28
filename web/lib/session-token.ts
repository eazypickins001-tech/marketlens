/**
 * Session token: signing and verification only.
 *
 * Deliberately free of Next.js imports so it can be unit-tested outside the
 * framework. The cookie plumbing lives in session.ts.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_MAX_AGE = 60 * 60 * 24 * 14;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new Error('AUTH_SECRET must be set to at least 32 characters');
  }
  return value;
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function createSessionValue(email: string, now = Date.now()): string {
  const payload = `${email}|${now + SESSION_MAX_AGE * 1000}`;
  return `${Buffer.from(payload).toString('base64url')}.${sign(payload)}`;
}

export function parseSessionValue(
  value: string | undefined,
  now = Date.now(),
): { email: string } | null {
  if (!value) return null;

  const [body, signature] = value.split('.');
  if (!body || !signature) return null;

  const payload = Buffer.from(body, 'base64url').toString('utf8');
  const expected = sign(payload);
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;

  const [email, expires] = payload.split('|');
  if (!email || !expires) return null;
  if (Number(expires) < now) return null;

  return { email };
}
