/**
 * Pure tenant-key derivation. No database, no framework imports, so it can be
 * unit-tested directly with `node --test`.
 */

import { createHash } from 'node:crypto';

/**
 * Deterministic, readable tenant key derived from the owner's email.
 * Example: denorgerald@gmail.com -> denorgerald-3f2a
 */
export function tenantSlugFor(email: string): string {
  const owner = email.trim().toLowerCase();
  const local = owner.split('@')[0] ?? 'tenant';
  const base =
    local
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24) || 'tenant';
  const suffix = createHash('sha256').update(owner).digest('hex').slice(0, 4);
  return `${base}-${suffix}`;
}
