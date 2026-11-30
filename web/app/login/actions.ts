'use server';

import { redirect } from 'next/navigation';

import { createLoginToken, isAllowed, sendMagicLink } from '@/lib/auth';
import { publicBaseUrl } from '@/lib/base-url';

export async function requestLink(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();

  if (!email || !email.includes('@')) redirect('/login?error=invalid');
  if (!isAllowed(email)) redirect('/login?error=notallowed');

  const token = await createLoginToken(email);

  // Never built from request headers: behind Traefik those resolve to 10.0.0.1:3100.
  const url = `${publicBaseUrl()}/auth/verify?token=${encodeURIComponent(token)}`;

  const result = await sendMagicLink(email, url);
  redirect(result.delivered ? '/login?sent=1' : '/login?logged=1');
}
