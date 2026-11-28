import { redirect } from 'next/navigation';

import { readSession } from './session';

/** Server-side guard for pages and actions. */
export async function requireSession(): Promise<{ email: string }> {
  const session = await readSession();
  if (!session) redirect('/login');
  return session;
}
