import { NextResponse } from 'next/server';

import { db, ensureTables } from '@/lib/db';

const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/**
 * Open pixel for the weekly brief. Every failure path still returns the pixel:
 * a broken image must never show up in someone's inbox.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const tenant = url.searchParams.get('t');
  const run = url.searchParams.get('r');

  try {
    if (tenant) {
      await ensureTables();
      await db().query(
        `INSERT INTO web_email_event (tenant_key, kind, target, run_id, user_agent)
         VALUES ($1, 'open', NULL, $2, $3)`,
        [tenant.slice(0, 80), run?.slice(0, 80) ?? null, request.headers.get('user-agent')?.slice(0, 240) ?? null],
      );
    }
  } catch {
    // Recording telemetry must never break delivery.
  }

  return new NextResponse(PIXEL, {
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'Content-Length': String(PIXEL.length),
    },
  });
}
