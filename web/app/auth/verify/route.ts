import { NextResponse } from 'next/server';

import { consumeLoginToken } from '@/lib/auth';
import { setSession } from '@/lib/session';

export async function GET(request: Request): Promise<NextResponse> {
  const token = new URL(request.url).searchParams.get('token');

  if (!token) {
    return NextResponse.redirect(new URL('/login?error=missing', request.url));
  }

  const email = await consumeLoginToken(token);
  if (!email) {
    return NextResponse.redirect(new URL('/login?error=expired', request.url));
  }

  await setSession(email);
  return NextResponse.redirect(new URL('/dashboard', request.url));
}
