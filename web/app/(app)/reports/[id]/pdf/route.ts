import { chromium } from 'playwright-core';

import { getBrief } from '@/lib/data';
import { readSession } from '@/lib/session';
import { resolveTenant } from '@/lib/tenant';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await readSession();
  if (!session) return new Response('Unauthorized', { status: 401 });

  const { tenantKey } = await resolveTenant(session.email);
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) return new Response('Brief not found', { status: 404 });

  const brief = await getBrief(tenantKey, id);
  if (!brief) return new Response('Brief not found', { status: 404 });

  const browser = await chromium.connectOverCDP(
    process.env.BROWSER_WS_ENDPOINT ?? 'ws://127.0.0.1:3000',
  );
  try {
    const page = await browser.newPage();
    await page.setContent(brief.html, { waitUntil: 'networkidle' });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' },
    });

    return new Response(new Uint8Array(pdf), {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="marketlens-brief-${id}.pdf"`,
        'cache-control': 'no-store',
      },
    });
  } finally {
    await browser.close().catch(() => undefined);
  }
}
