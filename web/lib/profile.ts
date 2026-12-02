import { db, ensureTables } from './db';

export interface TenantProfile {
  tenantKey: string;
  ownerEmail: string;
  businessName: string;
  contactName: string | null;
  storeUrl: string | null;
  country: string | null;
  phone: string | null;
}

interface Row {
  tenant_key: string;
  owner_email: string;
  display_name: string | null;
  contact_name: string | null;
  store_url: string | null;
  country: string | null;
  phone: string | null;
}

const map = (row: Row): TenantProfile => ({
  tenantKey: row.tenant_key,
  ownerEmail: row.owner_email,
  businessName: row.display_name ?? row.tenant_key,
  contactName: row.contact_name,
  storeUrl: row.store_url,
  country: row.country,
  phone: row.phone,
});

export async function loadProfile(tenantKey: string): Promise<TenantProfile | null> {
  await ensureTables();
  const result = await db().query<Row>(
    `SELECT tenant_key, owner_email, display_name, contact_name, store_url, country, phone
       FROM web_tenant WHERE tenant_key = $1`,
    [tenantKey],
  );
  const row = result.rows[0];
  return row ? map(row) : null;
}

/** The fields a useful first brief needs. Empty means the profile is ready. */
export function missingProfileFields(profile: TenantProfile | null): string[] {
  if (!profile) return ['Business profile'];
  const missing: string[] = [];
  if (!profile.businessName || profile.businessName === profile.tenantKey) {
    missing.push('Business name');
  }
  if (!profile.contactName) missing.push('Your name');
  if (!profile.storeUrl) missing.push('Store URL');
  if (!profile.country) missing.push('Country');
  return missing;
}
