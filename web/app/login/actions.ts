'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { createLoginToken, isAllowed, sendMagicLink } from '@/lib/auth';

export async function requestLink(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();

  if (!email || !email.includes('@')) redirect('/login?error=invalid');
  if (!isAllowed(email)) redirect('/login?error=notallowed');

  const token = await createLoginToken(email);

  const headerList = await headers();
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host') ?? 'localhost:3100';
  const proto = headerList.get('x-forwarded-proto') ?? 'http';
  const url = `${proto}://${host}/auth/verify?token=${encodeURIComponent(token)}`;

  const result = await sendMagicLink(email, url);
  redirect(result.delivered ? '/login?sent=1' : '/login?logged=1');
}
