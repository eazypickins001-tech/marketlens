'use server';

import { redirect } from 'next/navigation';

import { requireSession } from '@/lib/guard';
import { clearSession } from '@/lib/session';

export async function logout(): Promise<void> {
  await requireSession();
  await clearSession();
  redirect('/login');
}
