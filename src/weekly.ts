/**
 * Weekly, every tenant.
 *
 * The scheduler used to run one hard-coded catalogue. Now it takes the tenant
 * list from the database and runs the same pipeline once per tenant, with that
 * tenant's own inputs and its owner's email as the recipient.
 *
 * One tenant failing must not stop the others, so each run is a separate child
 * process and the exit code only reflects "something failed".
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { Client } from 'pg';

interface TenantRow {
  tenant_key: string;
  owner_email: string;
  product: string | null;
  status: string | null;
  trial_ends_at: Date | null;
}

function runTenant(tenantKey: string, csv: string, competitors: string, email: string): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        '--env-file=.env',
        'dist/src/brief.js',
        csv,
        competitors,
        '--tenant',
        tenantKey,
        '--email',
        email,
      ],
      { cwd: process.cwd(), stdio: ['ignore', 'inherit', 'inherit'] },
    );

    child.on('error', (error) => {
      console.error(`  ${tenantKey}: could not start the brief: ${error.message}`);
      resolve(1);
    });
    child.on('close', (code) => resolve(code ?? 1));
  });
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');

  const client = new Client({ connectionString });
  await client.connect();

  let tenants: TenantRow[] = [];
  try {
    const result = await client.query<TenantRow>(
      `SELECT t.tenant_key, t.owner_email, s.product, s.status, s.trial_ends_at
         FROM web_tenant t LEFT JOIN web_subscription s ON s.tenant_key = t.tenant_key
        ORDER BY t.tenant_key`,
    );
    tenants = result.rows;
  } finally {
    await client.end();
  }

  if (tenants.length === 0) {
    console.log('No tenants registered; nothing to send.');
    return;
  }

  let failed = 0;
  let sent = 0;

  for (const tenant of tenants) {
    const product = tenant.product ?? 'pricelens';
    const status = tenant.status ?? 'trialing';
    const trialRunning =
      status === 'trialing' &&
      (!tenant.trial_ends_at || new Date(tenant.trial_ends_at).getTime() > Date.now());
    const entitled =
      (trialRunning || status === 'active') && (product === 'pricelens' || product === 'bundle');
    if (!entitled) {
      console.log(`${tenant.tenant_key}: skipped (no PriceLens entitlement)`);
      continue;
    }

    const dir = join('data', tenant.tenant_key);
    const csv = join(dir, 'catalogue.csv');
    const competitors = join(dir, 'competitors.json');

    if (!existsSync(csv) || !existsSync(competitors)) {
      console.log(`${tenant.tenant_key}: skipped (no catalogue imported yet)`);
      continue;
    }

    console.log(`\n=== ${tenant.tenant_key} -> ${tenant.owner_email} ===`);
    const code = await runTenant(tenant.tenant_key, csv, competitors, tenant.owner_email);
    if (code === 0) sent += 1;
    else failed += 1;
  }

  console.log(`\ntenants: ${tenants.length}, delivered: ${sent}, failed: ${failed}`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(`FAILED: ${detail || '(no message)'}`);
  process.exitCode = 1;
});
