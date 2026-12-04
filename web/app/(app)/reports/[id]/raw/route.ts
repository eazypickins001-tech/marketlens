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

  return new Response(brief.html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:;",
    },
  });
}
