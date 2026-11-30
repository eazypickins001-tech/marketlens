import { redirect } from 'next/navigation';

import { isAdminEmail } from './admin-allowlist';
import { requireSession, type PortalSession } from './guard';

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdmin(email: string): boolean {
  return isAdminEmail(email, process.env.ADMIN_EMAILS);
}

/**
 * Admin access. A non-admin is sent to their dashboard rather than shown a 403,
 * so the panel's existence is not advertised.
 */
export async function requireAdmin(): Promise<PortalSession> {
  const session = await requireSession();
  if (!isAdmin(session.email)) redirect('/dashboard');
  return session;
}
