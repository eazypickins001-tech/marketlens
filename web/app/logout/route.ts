import { NextResponse } from 'next/server';

import { publicBaseUrl } from '@/lib/base-url';
import { clearSession } from '@/lib/session';

/**
 * Plain GET sign-out. The server-action form can fail silently when hydration
 * or the action request is interrupted; a link always works, including on
 * mobile where the header can overflow.
 */
export async function GET(): Promise<Response> {
  await clearSession();
  return NextResponse.redirect(new URL('/login?signedout=1', publicBaseUrl()));
}
