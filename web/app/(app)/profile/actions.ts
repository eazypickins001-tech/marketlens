'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/lib/db';
import { requireSession } from '@/lib/guard';

const clean = (value: FormDataEntryValue | null): string => String(value ?? '').trim();

export async function updateProfile(formData: FormData): Promise<void> {
  const { tenantKey } = await requireSession();

  const businessName = clean(formData.get('businessName'));
  const contactName = clean(formData.get('contactName'));
  const storeUrl = clean(formData.get('storeUrl'));
  const country = clean(formData.get('country'));
  const phone = clean(formData.get('phone'));

  if (!businessName) {
    redirect('/profile?error=' + encodeURIComponent('A business name is required.'));
  }
  if (storeUrl && !/^https?:\/\//i.test(storeUrl)) {
    redirect('/profile?error=' + encodeURIComponent('Store URL must start with http:// or https://'));
  }

  await db().query(
    `UPDATE web_tenant
        SET display_name = $2,
            contact_name = $3,
            store_url = $4,
            country = $5,
            phone = $6,
            updated_at = now()
      WHERE tenant_key = $1`,
    [tenantKey, businessName, contactName || null, storeUrl || null, country || null, phone || null],
  );

  revalidatePath('/profile');
  revalidatePath('/dashboard');
  revalidatePath('/onboarding');
  redirect('/profile?saved=1');
}
