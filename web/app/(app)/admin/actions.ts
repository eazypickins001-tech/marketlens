'use server';

import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { parseOverride, planIdOf } from '@/lib/limits';
import { appRoot, runBrief } from '@/lib/pipeline';
import { PLAN_ORDER } from '@/lib/plans';
import { isProductId } from '@/lib/products';
import { tenantSlugFor } from '@/lib/tenant-slug';

const EDITABLE_STATUS = new Set(['trialing', 'active', 'past_due', 'canceled']);
const TRIAL_DAYS = 14;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Before {
  owner_email: string;
  product: string;
  display_name: string | null;
  plan: string;
  status: string;
  trial_ends_at: Date | null;
  override_competitors: number | null;
  override_catalogue_rows: number | null;
  floor_margin_pct: string | null;
}

const fail = (message: string): never => {
  redirect(`/admin?error=${encodeURIComponent(message)}`);
};

const notice = (message: string): never => {
  redirect(`/admin?notice=${encodeURIComponent(message)}`);
};

async function loadBefore(tenantKey: string): Promise<Before | null> {
  const result = await db().query<Before>(
    `SELECT t.owner_email, t.display_name, t.override_competitors, t.override_catalogue_rows,
            t.floor_margin_pct,
            COALESCE(s.product, 'pricelens') AS product,
            COALESCE(s.plan, 'starter') AS plan,
            COALESCE(s.status, 'trialing') AS status,
            s.trial_ends_at
       FROM web_tenant t
       LEFT JOIN web_subscription s ON s.tenant_key = t.tenant_key
      WHERE t.tenant_key = $1`,
    [tenantKey],
  );
  return result.rows[0] ?? null;
}

async function audit(adminEmail: string, tenantKey: string, action: string, before: unknown, after: unknown): Promise<void> {
  await db().query(
    `INSERT INTO admin_audit (admin_email, tenant_key, action, before, after)
     VALUES ($1, $2, $3, $4, $5)`,
    [adminEmail, tenantKey, action, JSON.stringify(before), JSON.stringify(after)],
  );
}

export async function updateTenant(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const tenantKey = String(formData.get('tenantKey') ?? '').trim();
  const displayName = String(formData.get('displayName') ?? '').trim();
  const ownerEmail = String(formData.get('ownerEmail') ?? '').trim().toLowerCase();
  const plan = String(formData.get('plan') ?? '').trim();
  const status = String(formData.get('status') ?? '').trim();
  const product = String(formData.get('product') ?? '').trim();
  const overrideCompetitors = parseOverride(formData.get('overrideCompetitors'));
  const overrideCatalogueRows = parseOverride(formData.get('overrideCatalogueRows'));
  const floorRaw = String(formData.get('floorMarginPct') ?? '').trim();
  const floorMarginPct = floorRaw === '' ? null : Number(floorRaw);

  if (!tenantKey) fail('Missing tenant.');
  if (!EMAIL.test(ownerEmail)) fail(`"${ownerEmail}" is not a valid email.`);
  if (!planIdOf(plan)) fail(`Unknown plan "${plan}".`);
  if (!PLAN_ORDER.includes(plan as (typeof PLAN_ORDER)[number])) fail(`Unknown plan "${plan}".`);
  if (!EDITABLE_STATUS.has(status)) fail(`Unknown status "${status}".`);
  if (!isProductId(product)) fail(`Unknown product "${product}".`);
  if (
    floorMarginPct !== null &&
    (!Number.isFinite(floorMarginPct) || floorMarginPct < 0 || floorMarginPct > 99)
  ) {
    fail('Floor margin must be a number from 0 to 99.');
  }

  const before = await loadBefore(tenantKey);
  if (!before) {
    fail('Tenant not found.');
    return;
  }

  const now = Date.now();
  const currentEnd = before.trial_ends_at ? new Date(before.trial_ends_at).getTime() : null;
  const trialRunning = currentEnd !== null && currentEnd > now;

  // Changing the status must actually change what the user sees. Setting
  // "trialing" on an expired trial used to keep the past date, so the account
  // still rendered as expired and the change looked ignored.
  let trialEnds = before.trial_ends_at;
  if (status === 'trialing' && (!trialRunning || before.status !== 'trialing')) {
    trialEnds = new Date(now + TRIAL_DAYS * 86_400_000);
  }
  if (status === 'active') {
    // Active is not a trial: drop the leftover trial date so nothing shows
    // "expired" beside an active subscription.
    trialEnds = null;
  }

  try {
    await db().query(
      `UPDATE web_tenant
          SET display_name = $2, owner_email = $3,
              override_competitors = $4, override_catalogue_rows = $5,
              floor_margin_pct = $6
        WHERE tenant_key = $1`,
      [tenantKey, displayName || null, ownerEmail, overrideCompetitors, overrideCatalogueRows, floorMarginPct],
    );
  } catch (error) {
    if (typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505') {
      fail('That email already owns a tenant. One email, one tenant.');
    }
    throw error;
  }

  await db().query(
    `INSERT INTO web_subscription (tenant_key, plan, status, trial_ends_at, updated_at, product)
     VALUES ($1, $2, $3, $4, now(), $5)
     ON CONFLICT (tenant_key) DO UPDATE
       SET product = EXCLUDED.product,
           plan = EXCLUDED.plan,
           status = EXCLUDED.status,
           trial_ends_at = EXCLUDED.trial_ends_at,
           updated_at = now()`,
    [tenantKey, plan, status, trialEnds, product],
  );

  await audit(admin.email, tenantKey, 'update_tenant', before, {
    owner_email: ownerEmail,
    display_name: displayName || null,
    product,
    plan,
    status,
    trial_ends_at: trialEnds,
    override_competitors: overrideCompetitors,
    override_catalogue_rows: overrideCatalogueRows,
    floor_margin_pct: floorMarginPct,
  });

  revalidatePath('/admin');
  revalidatePath('/billing');
  revalidatePath('/dashboard');
  notice(`${tenantKey} saved.`);
}

/** Run the pipeline for one tenant, optionally emailing the brief. */
export async function runTenantNow(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const tenantKey = String(formData.get('tenantKey') ?? '').trim();
  const deliver = formData.get('deliver') === '1';
  if (!tenantKey) fail('Missing tenant.');

  const dir = join(appRoot(), 'data', tenantKey);
  const catalogue = join(dir, 'catalogue.csv');
  const competitors = join(dir, 'competitors.json');
  if (!existsSync(catalogue) || !existsSync(competitors)) {
    fail(`${tenantKey} has no catalogue imported yet. Import it from their account or the CLI.`);
  }

  const before = await loadBefore(tenantKey);
  if (!before) {
    fail('Tenant not found.');
    return;
  }

  const result = await runBrief(tenantKey, catalogue, competitors, deliver ? { email: before.owner_email } : {});
  await audit(admin.email, tenantKey, deliver ? 'run_and_send' : 'run', null, {
    ok: result.ok,
    durationMs: result.durationMs,
    deliveredTo: deliver ? before.owner_email : null,
    summary: result.summary.slice(0, 800),
  });

  revalidatePath('/admin');
  revalidatePath('/dashboard');

  if (!result.ok) {
    fail(`Run failed after ${Math.round(result.durationMs / 1000)}s. ${result.summary.slice(0, 300)}`);
  }
  notice(`Run finished in ${Math.round(result.durationMs / 1000)}s${deliver ? `, brief emailed to ${before.owner_email}` : ''}.`);
}

/** Destructive. Requires the tenant key typed and a reason. */
export async function deleteTenant(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const tenantKey = String(formData.get('tenantKey') ?? '').trim();
  const confirm = String(formData.get('confirm') ?? '').trim();
  const reason = String(formData.get('reason') ?? '').trim();

  if (!tenantKey) fail('Missing tenant.');
  if (confirm !== tenantKey) fail('Type the tenant key exactly to confirm deletion.');
  if (reason.length < 4) fail('A reason is required.');

  const before = await loadBefore(tenantKey);
  if (!before) {
    fail('Tenant not found.');
    return;
  }

  const counts = await db().query<{ observations: string; decisions: string; pending: string }>(
    `SELECT (SELECT count(*) FROM price_observation WHERE tenant_key = $1) AS observations,
            (SELECT count(*) FROM match_decision     WHERE tenant_key = $1) AS decisions,
            (SELECT count(*) FROM match_pending      WHERE tenant_key = $1) AS pending`,
    [tenantKey],
  );

  const client = await db().connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO admin_audit (admin_email, tenant_key, action, before, after)
       VALUES ($1, $2, 'delete_tenant', $3, $4)`,
      [
        admin.email,
        tenantKey,
        JSON.stringify({ ...before, ...counts.rows[0] }),
        JSON.stringify({ reason }),
      ],
    );
    for (const table of ['price_observation', 'match_decision', 'match_pending', 'web_login_token', 'web_subscription']) {
      await client.query(`DELETE FROM ${table} WHERE tenant_key = $1`, [tenantKey]);
    }
    await client.query(`DELETE FROM web_tenant WHERE tenant_key = $1`, [tenantKey]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  revalidatePath('/admin');
  notice(`Deleted ${tenantKey}. Reason recorded: ${reason}`);
}

/** Create a tenant from the admin panel. */
export async function createTenant(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const ownerEmail = String(formData.get('ownerEmail') ?? '').trim().toLowerCase();
  const displayName = String(formData.get('displayName') ?? '').trim();
  const product = String(formData.get('product') ?? '').trim();
  const plan = String(formData.get('plan') ?? '').trim();
  const status = String(formData.get('status') ?? '').trim();

  if (!EMAIL.test(ownerEmail)) fail(`"${ownerEmail}" is not a valid email.`);
  if (!isProductId(product)) fail(`Unknown product "${product}".`);
  if (!PLAN_ORDER.includes(plan as (typeof PLAN_ORDER)[number])) fail(`Unknown plan "${plan}".`);
  if (!EDITABLE_STATUS.has(status)) fail(`Unknown status "${status}".`);

  const tenantKey = tenantSlugFor(ownerEmail);
  const trialEnds = status === 'trialing' ? new Date(Date.now() + TRIAL_DAYS * 86_400_000) : null;

  try {
    await db().query(
      `INSERT INTO web_tenant (tenant_key, owner_email, display_name) VALUES ($1, $2, $3)`,
      [tenantKey, ownerEmail, displayName || null],
    );
  } catch (error) {
    if (typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505') {
      fail('That email already has an account.');
    }
    throw error;
  }

  await db().query(
    `INSERT INTO web_subscription (tenant_key, product, plan, status, trial_ends_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (tenant_key) DO UPDATE
       SET product = EXCLUDED.product,
           plan = EXCLUDED.plan,
           status = EXCLUDED.status,
           trial_ends_at = EXCLUDED.trial_ends_at,
           updated_at = now()`,
    [tenantKey, product, plan, status, trialEnds],
  );

  await audit(admin.email, tenantKey, 'create_tenant', null, {
    owner_email: ownerEmail,
    display_name: displayName || null,
    product,
    plan,
    status,
  });

  revalidatePath('/admin');
  notice(`${ownerEmail} added as ${tenantKey}.`);
}
/** Activate a plan by hand, for cash or transfers arranged outside the app. */
export async function activateTenant(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const tenantKey = String(formData.get('tenantKey') ?? '').trim();
  const product = String(formData.get('product') ?? '').trim();
  const plan = String(formData.get('plan') ?? '').trim();
  const daysRaw = Number(formData.get('days') ?? 30);
  const days = Number.isFinite(daysRaw) && daysRaw >= 1 && daysRaw <= 365 ? Math.round(daysRaw) : 30;

  if (!tenantKey) fail('Missing tenant.');
  if (!isProductId(product)) fail(`Unknown product "${product}".`);
  if (!PLAN_ORDER.includes(plan as (typeof PLAN_ORDER)[number])) fail(`Unknown plan "${plan}".`);

  await db().query(
    `INSERT INTO web_subscription (tenant_key, product, plan, status, trial_ends_at, current_period_end, updated_at)
     VALUES ($1, $2, $3, 'active', NULL, now() + ($4 || ' days')::interval, now())
     ON CONFLICT (tenant_key) DO UPDATE
       SET product = EXCLUDED.product,
           plan = EXCLUDED.plan,
           status = 'active',
           trial_ends_at = NULL,
           current_period_end = EXCLUDED.current_period_end,
           updated_at = now()`,
    [tenantKey, product, plan, String(days)],
  );

  await audit(admin.email, tenantKey, 'activate_plan', null, { product, plan, days });
  revalidatePath('/admin');
  revalidatePath('/billing');
  revalidatePath('/dashboard');
  notice(`${tenantKey} activated on ${product} ${plan} for ${days} days.`);
}

/** Mark a bank transfer request paid and start the paid period. */
export async function resolvePaymentRequest(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const reference = String(formData.get('reference') ?? '').trim();
  const decision = String(formData.get('decision') ?? '').trim();
  const daysRaw = Number(formData.get('days') ?? 30);
  const days = Number.isFinite(daysRaw) && daysRaw >= 1 && daysRaw <= 365 ? Math.round(daysRaw) : 30;

  if (!reference) fail('Missing reference.');
  if (decision !== 'activate' && decision !== 'dismiss') fail('Unknown decision.');

  const found = await db().query<{
    tenant_key: string;
    product: string;
    plan: string;
    status: string;
  }>(
    `SELECT tenant_key, product, plan, status FROM web_payment_request WHERE reference = $1`,
    [reference],
  );
  const row = found.rows[0];
  if (!row) fail('Payment request not found.');
  if (row.status !== 'pending') fail(`That request is already ${row.status}.`);

  if (decision === 'activate') {
    await db().query(
      `INSERT INTO web_subscription (tenant_key, product, plan, status, trial_ends_at, current_period_end, updated_at)
       VALUES ($1, $2, $3, 'active', NULL, now() + ($4 || ' days')::interval, now())
       ON CONFLICT (tenant_key) DO UPDATE
         SET product = EXCLUDED.product,
             plan = EXCLUDED.plan,
             status = 'active',
             trial_ends_at = NULL,
             current_period_end = EXCLUDED.current_period_end,
             updated_at = now()`,
      [row.tenant_key, row.product, row.plan, String(days)],
    );
  }

  await db().query(
    `UPDATE web_payment_request
        SET status = $2, resolved_at = now(), resolved_by = $3
      WHERE reference = $1`,
    [reference, decision === 'activate' ? 'paid' : 'dismissed', admin.email],
  );

  await audit(admin.email, row.tenant_key, `payment_${decision}`, null, {
    reference,
    days,
    product: row.product,
    plan: row.plan,
  });

  revalidatePath('/admin');
  revalidatePath('/billing');
  revalidatePath('/dashboard');
  notice(
    `${reference} ${decision === 'activate' ? 'marked paid and activated' : 'dismissed'}.`,
  );
}