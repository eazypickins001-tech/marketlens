'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { PLAN_ORDER } from '@/lib/plans';

const EDITABLE_STATUS = new Set(['trialing', 'active', 'past_due', 'canceled']);
const TRIAL_DAYS = 14;

interface Before {
  display_name: string | null;
  plan: string;
  status: string;
  trial_ends_at: Date | null;
}

export async function updateTenant(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const tenantKey = String(formData.get('tenantKey') ?? '').trim();
  const displayName = String(formData.get('displayName') ?? '').trim();
  const plan = String(formData.get('plan') ?? '').trim();
  const status = String(formData.get('status') ?? '').trim();

  const fail = (message: string): never => {
    redirect(`/admin?error=${encodeURIComponent(message)}`);
  };

  if (!tenantKey) fail('Missing tenant.');
  if (!PLAN_ORDER.includes(plan as (typeof PLAN_ORDER)[number])) fail(`Unknown plan "${plan}".`);
  if (!EDITABLE_STATUS.has(status)) fail(`Unknown status "${status}".`);

  const existing = await db().query<Before>(
    `SELECT t.display_name, COALESCE(s.plan, 'starter') AS plan,
            COALESCE(s.status, 'trialing') AS status, s.trial_ends_at
       FROM web_tenant t
       LEFT JOIN web_subscription s ON s.tenant_key = t.tenant_key
      WHERE t.tenant_key = $1`,
    [tenantKey],
  );
  const before = existing.rows[0];
  if (!before) fail('Tenant not found.');

  const trialEnds =
    status === 'trialing' && !before.trial_ends_at
      ? new Date(Date.now() + TRIAL_DAYS * 86_400_000)
      : before.trial_ends_at;

  await db().query(`UPDATE web_tenant SET display_name = $2 WHERE tenant_key = $1`, [
    tenantKey,
    displayName || null,
  ]);

  await db().query(
    `INSERT INTO web_subscription (tenant_key, plan, status, trial_ends_at, updated_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (tenant_key) DO UPDATE
       SET plan = EXCLUDED.plan,
           status = EXCLUDED.status,
           trial_ends_at = EXCLUDED.trial_ends_at,
           updated_at = now()`,
    [tenantKey, plan, status, trialEnds],
  );

  await db().query(
    `INSERT INTO admin_audit (admin_email, tenant_key, action, before, after)
     VALUES ($1, $2, 'update_tenant', $3, $4)`,
    [
      admin.email,
      tenantKey,
      JSON.stringify({
        display_name: before.display_name,
        plan: before.plan,
        status: before.status,
        trial_ends_at: before.trial_ends_at,
      }),
      JSON.stringify({ display_name: displayName || null, plan, status, trial_ends_at: trialEnds }),
    ],
  );

  revalidatePath('/admin');
  revalidatePath('/billing');
  revalidatePath('/dashboard');

  redirect(`/admin?saved=${encodeURIComponent(tenantKey)}`);
}
