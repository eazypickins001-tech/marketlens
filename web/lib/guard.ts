import { redirect } from 'next/navigation';

import { readSession } from './session';
import { resolveTenant } from './tenant';

export interface PortalSession {
  email: string;
  tenantKey: string;
  displayName: string;
}

/** Server-side guard for pages and actions. Resolves the caller's tenant. */
export async function requireSession(): Promise<PortalSession> {
  const session = await readSession();
  if (!session) redirect('/login');

  const tenant = await resolveTenant(session.email);
  return { email: session.email, tenantKey: tenant.tenantKey, displayName: tenant.displayName };
}
