import { randomBytes } from 'node:crypto';

import { db, ensureTables } from './db';
import { tenantSlugFor } from './tenant-slug';

export { tenantSlugFor };

export interface Tenant {
  tenantKey: string;
  displayName: string;
}

/**
 * Find or create the tenant for an email.
 *
 * Signing in is signing up: any address on the allowlist gets its own empty
 * tenant on first login. The allowlist is the only gate, which is why it must
 * never be empty.
 */
export async function resolveTenant(email: string): Promise<Tenant> {
  await ensureTables();
  const owner = email.trim().toLowerCase();

  const existing = await findOwner(owner);
  if (existing) return existing;

  const displayName = owner.split('@')[0] ?? owner;
  let slug = tenantSlugFor(owner);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) slug = `${tenantSlugFor(owner).slice(0, 24)}-${randomBytes(2).toString('hex')}`;

    try {
      await db().query(
        `INSERT INTO web_tenant (tenant_key, owner_email, display_name) VALUES ($1, $2, $3)`,
        [slug, owner, displayName],
      );
      return { tenantKey: slug, displayName };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Either this request lost a race on owner_email, or the slug is taken.
      const raced = await findOwner(owner);
      if (raced) return raced;
    }
  }

  throw new Error(`could not allocate a tenant key for ${owner}`);
}

async function findOwner(owner: string): Promise<Tenant | null> {
  const result = await db().query<{ tenant_key: string; display_name: string | null }>(
    `SELECT tenant_key, display_name FROM web_tenant WHERE owner_email = $1`,
    [owner],
  );
  const row = result.rows[0];
  return row ? { tenantKey: row.tenant_key, displayName: row.display_name ?? row.tenant_key } : null;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505';
}
