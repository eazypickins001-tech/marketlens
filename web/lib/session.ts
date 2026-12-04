import { cookies } from 'next/headers';

import { createSessionValue, parseSessionValue, SESSION_MAX_AGE } from './session-token';

const COOKIE = 'ml_session';

export async function readSession(): Promise<{ email: string } | null> {
  const jar = await cookies();
  return parseSessionValue(jar.get(COOKIE)?.value);
}

export async function setSession(email: string): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, createSessionValue(email), {
    httpOnly: true,
    sameSite: 'lax',
    // Set COOKIE_SECURE=true once the app is behind TLS.
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  // Set an expired cookie with the same attributes it was created with.
  // `delete` can miss when a proxy or attribute mismatch is involved.
  jar.set(COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: 0,
  });
}
