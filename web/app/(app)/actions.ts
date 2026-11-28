import { redirect } from 'next/navigation';

import { requireSession } from '@/lib/guard';

export async function logout(): Promise<void> {
  const { clearSession } = await import('@/lib/session');
  await requireSession();
  await clearSession();
  redirect('/login');
}
