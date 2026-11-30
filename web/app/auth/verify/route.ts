import { NextResponse } from 'next/server';

import { consumeLoginToken } from '@/lib/auth';
import { publicBaseUrl } from '@/lib/base-url';
import { setSession } from '@/lib/session';
import { getOrStartSubscription } from '@/lib/subscription';
import { resolveTenant } from '@/lib/tenant';

export async function GET(request: Request): Promise<NextResponse> {
  const token = new URL(request.url).searchParams.get('token');

  if (!token) {
    return NextResponse.redirect(new URL('/login?error=missing', publicBaseUrl()));
  }

  const email = await consumeLoginToken(token);
  if (!email) {
    return NextResponse.redirect(new URL('/login?error=expired', publicBaseUrl()));
  }

  // First sign-in is sign-up: create the tenant and start its trial here, so
  // every portal page already has an entitlement to read.
  const tenant = await resolveTenant(email);
  await getOrStartSubscription(tenant.tenantKey);

  await setSession(email);
  return NextResponse.redirect(new URL('/dashboard', publicBaseUrl()));
}
