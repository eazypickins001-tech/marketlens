import { Pool } from 'pg';

let pool: Pool | null = null;

export function db(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set for the web app');
    pool = new Pool({ connectionString, max: 3 });
  }
  return pool;
}

export function tenantKey(): string {
  return process.env.TENANT_KEY ?? 'ajira';
}

/** The web app owns its auth and tenant tables; the pipeline tables come from the CLI. */
export async function ensureTables(): Promise<void> {
  await db().query(`
    CREATE TABLE IF NOT EXISTS web_login_token (
      tenant_key  TEXT NOT NULL,
      token_hash  TEXT NOT NULL,
      email       TEXT NOT NULL,
      expires_at  TIMESTAMPTZ NOT NULL,
      used_at     TIMESTAMPTZ,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (tenant_key, token_hash)
    );

    CREATE TABLE IF NOT EXISTS web_subscription (
      tenant_key            TEXT PRIMARY KEY,
      plan                  TEXT NOT NULL DEFAULT 'starter',
      status                TEXT NOT NULL DEFAULT 'trialing',
      trial_ends_at         TIMESTAMPTZ,
      current_period_end    TIMESTAMPTZ,
      stripe_customer_id    TEXT,
      stripe_subscription_id TEXT,
      updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS web_subscription_stripe_idx
      ON web_subscription (stripe_subscription_id)
      WHERE stripe_subscription_id IS NOT NULL;

    ALTER TABLE web_subscription ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'stripe';
    ALTER TABLE web_subscription ADD COLUMN IF NOT EXISTS external_id TEXT;
    CREATE INDEX IF NOT EXISTS web_subscription_external_idx
      ON web_subscription (provider, external_id);

    CREATE TABLE IF NOT EXISTS web_tenant (
      tenant_key    TEXT PRIMARY KEY,
      owner_email   TEXT NOT NULL UNIQUE,
      display_name  TEXT,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}
