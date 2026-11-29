'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { requireSession } from '@/lib/guard';

async function record(
  tenant: string,
  formData: FormData,
  status: 'confirmed' | 'rejected',
  competitorItemId: string,
  reason: string,
): Promise<void> {
  const catalogueItemId = String(formData.get('catalogueItemId') ?? '');
  if (!catalogueItemId) return;

  await db().query(
    `INSERT INTO match_decision (tenant_key, catalogue_item_id, competitor_item_id, status, reason, decided_at)
     VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (tenant_key, catalogue_item_id, competitor_item_id)
     DO UPDATE SET status = EXCLUDED.status, reason = EXCLUDED.reason, decided_at = now()`,
    [tenant, catalogueItemId, competitorItemId, status, reason],
  );

  // One decision per row clears it from the queue.
  await db().query(`DELETE FROM match_pending WHERE tenant_key = $1 AND catalogue_item_id = $2`, [
    tenant,
    catalogueItemId,
  ]);

  revalidatePath('/confirm');
  revalidatePath('/dashboard');
}

export async function approve(formData: FormData): Promise<void> {
  const { tenantKey } = await requireSession();
  const competitorItemId = String(formData.get('competitorItemId') ?? '');
  if (!competitorItemId) return;
  await record(tenantKey, formData, 'confirmed', competitorItemId, 'approved in web');
}

export async function reject(formData: FormData): Promise<void> {
  const { tenantKey } = await requireSession();
  const competitorItemId = String(formData.get('competitorItemId') ?? '');
  if (!competitorItemId) return;
  const reason = String(formData.get('reason') ?? 'rejected in web');
  await record(tenantKey, formData, 'rejected', competitorItemId, reason);
}

export async function link(formData: FormData): Promise<void> {
  const { tenantKey } = await requireSession();
  const competitorItemId = String(formData.get('competitorItemId') ?? '');
  if (!competitorItemId) return;
  await record(tenantKey, formData, 'confirmed', competitorItemId, 'linked in web');
}

export async function ignore(formData: FormData): Promise<void> {
  const { tenantKey } = await requireSession();
  await record(tenantKey, formData, 'rejected', '', 'ignored in web');
}
