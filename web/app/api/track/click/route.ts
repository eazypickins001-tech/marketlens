import { NextResponse } from 'next/server';

import { publicBaseUrl } from '@/lib/base-url';
import { db, ensureTables } from '@/lib/db';

/**
 * Click-through for brief links. Only same-origin destinations are honoured,
 * so this endpoint cannot be used as an open redirect.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const tenant = url.searchParams.get('t');
  const kind = url.searchParams.get('k') ?? 'link';
  const run = url.searchParams.get('r');
  const target = url.searchParams.get('u');

  const base = new URL(publicBaseUrl());
  let destination = new URL('/dashboard', base);

  if (target) {
    try {
      const candidate = new URL(target);
      if (candidate.protocol === 'https:' && candidate.host === base.host) {
        destination = candidate;
      }
    } catch {
      // Relative or malformed, fall back to the dashboard.
      destination = new URL('/dashboard', base);
    }
  }

  try {
    if (tenant) {
      await ensureTables();
      await db().query(
        `INSERT INTO web_email_event (tenant_key, kind, target, run_id, user_agent)
         VALUES ($1, 'click', $2, $3, $4)`,
        [
          tenant.slice(0, 80),
          kind.slice(0, 60),
          run?.slice(0, 80) ?? null,
          request.headers.get('user-agent')?.slice(0, 240) ?? null,
        ],
      );
    }
  } catch {
    // A lost click is better than a 500 in someone's inbox.
  }

  return NextResponse.redirect(destination, 302);
}
