/**
 * Tenant-level settings the brief needs. Read straight from Postgres because
 * the web app owns that table; a missing table or row simply means "no floor".
 */

import { Client } from 'pg';

export async function loadFloorMarginPct(tenantKey: string): Promise<number | null> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;

  const client = new Client({ connectionString });
  try {
    await client.connect();
    const result = await client.query<{ floor_margin_pct: string | number | null }>(
      `SELECT floor_margin_pct FROM web_tenant WHERE tenant_key = $1`,
      [tenantKey],
    );
    const value = result.rows[0]?.floor_margin_pct;
    if (value === null || value === undefined) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    // The brief must run even before the portal has created the column.
    return null;
  } finally {
    await client.end().catch(() => undefined);
  }
}
