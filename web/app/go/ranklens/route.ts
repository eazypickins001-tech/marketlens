/**
 * Hand-off to the SEO product.
 *
 * A route handler rather than a client link, because the token must be minted
 * server-side from the session and must never touch the browser before the
 * redirect.
 */

import { NextResponse } from 'next/server';

import { canAccess, upgradeMessage } from '@/lib/access';
import { publicBaseUrl } from '@/lib/base-url';
import { readSession } from '@/lib/session';
import { resolveTenant } from '@/lib/tenant';
import { mintSeoToken, seoBaseUrl, ssoConfigured } from '@/lib/sso';
import { getOrStartSubscription } from '@/lib/subscription';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const session = await readSession();
  if (!session) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const tenant = await resolveTenant(session.email);
  const subscription = await getOrStartSubscription(tenant.tenantKey);
  if (!canAccess(subscription, 'ranklens')) {
    return NextResponse.redirect(
      new URL('/billing?error=' + encodeURIComponent(upgradeMessage('ranklens')), publicBaseUrl()),
    );
  }

  // The handoff page only exists once the fork carrying the SSO plugin is
  // deployed. Until then, fall back to the normal sign-in so the nav link never
  // 404s.
  if (process.env.SEO_SSO_ENABLED !== 'true' || !ssoConfigured()) {
    return NextResponse.redirect(`${seoBaseUrl()}/sign-in`);
  }

  const token = mintSeoToken(session.email);
  if (!token) {
    return NextResponse.redirect(`${seoBaseUrl()}/sign-in`);
  }

  return NextResponse.redirect(
    `${seoBaseUrl()}/marketlens-sso?token=${encodeURIComponent(token)}`,
  );
}
