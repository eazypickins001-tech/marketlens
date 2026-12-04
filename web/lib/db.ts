import { Pool } from 'pg';

let pool: Pool | null = null;

export function db(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set for the web app');
    pool = new Pool({ connectionString, max: 5 });
  }
  return pool;
}

export function tenantKey(): string {
  return process.env.TENANT_KEY ?? 'ajira';
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS web_login_token (
    tenant_key  TEXT NOT NULL,
    token_hash  TEXT NOT NULL,
    email       TEXT NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_key, token_hash)
  );

  CREATE TABLE IF NOT EXISTS web_tenant (
    tenant_key    TEXT PRIMARY KEY,
    owner_email   TEXT NOT NULL UNIQUE,
    display_name  TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS web_subscription (
    tenant_key             TEXT PRIMARY KEY,
    plan                   TEXT NOT NULL DEFAULT 'starter',
    status                 TEXT NOT NULL DEFAULT 'trialing',
    trial_ends_at          TIMESTAMPTZ,
    current_period_end     TIMESTAMPTZ,
    stripe_customer_id     TEXT,
    stripe_subscription_id TEXT,
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE UNIQUE INDEX IF NOT EXISTS web_subscription_stripe_idx
    ON web_subscription (stripe_subscription_id)
    WHERE stripe_subscription_id IS NOT NULL;

  ALTER TABLE web_subscription ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'stripe';
  ALTER TABLE web_subscription ADD COLUMN IF NOT EXISTS external_id TEXT;
  CREATE INDEX IF NOT EXISTS web_subscription_external_idx
    ON web_subscription (provider, external_id);

  ALTER TABLE web_subscription ADD COLUMN IF NOT EXISTS product TEXT NOT NULL DEFAULT 'pricelens';

  ALTER TABLE web_tenant ADD COLUMN IF NOT EXISTS override_competitors INTEGER;
  ALTER TABLE web_tenant ADD COLUMN IF NOT EXISTS floor_margin_pct NUMERIC(5,2);
  ALTER TABLE web_tenant ADD COLUMN IF NOT EXISTS contact_name TEXT;
  ALTER TABLE web_tenant ADD COLUMN IF NOT EXISTS store_url TEXT;
  ALTER TABLE web_tenant ADD COLUMN IF NOT EXISTS country TEXT;
  ALTER TABLE web_tenant ADD COLUMN IF NOT EXISTS phone TEXT;
  ALTER TABLE web_tenant ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
  ALTER TABLE web_tenant ADD COLUMN IF NOT EXISTS override_catalogue_rows INTEGER;

  CREATE TABLE IF NOT EXISTS admin_audit (
    id           BIGSERIAL PRIMARY KEY,
    admin_email  TEXT NOT NULL,
    tenant_key   TEXT NOT NULL,
    action       TEXT NOT NULL,
    before       JSONB,
    after        JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS web_email_event (
    id          BIGSERIAL PRIMARY KEY,
    tenant_key  TEXT NOT NULL,
    kind        TEXT NOT NULL,
    target      TEXT,
    run_id      TEXT,
    user_agent  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS web_payment_request (
    id            BIGSERIAL PRIMARY KEY,
    tenant_key    TEXT NOT NULL,
    product       TEXT NOT NULL,
    plan          TEXT NOT NULL,
    amount_usd    NUMERIC(10,2),
    reference     TEXT NOT NULL UNIQUE,
    note          TEXT,
    status        TEXT NOT NULL DEFAULT 'pending',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at   TIMESTAMPTZ,
    resolved_by   TEXT
  );

  CREATE INDEX IF NOT EXISTS web_payment_request_status_idx
    ON web_payment_request (status, created_at DESC);

  CREATE TABLE IF NOT EXISTS web_brief (
    id          BIGSERIAL PRIMARY KEY,
    tenant_key  TEXT NOT NULL,
    html        TEXT NOT NULL,
    summary     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS web_brief_tenant_idx
    ON web_brief (tenant_key, created_at DESC);

  CREATE INDEX IF NOT EXISTS web_email_event_tenant_idx
    ON web_email_event (tenant_key, created_at DESC);
`;

/**
 * Arbitrary but stable key. Two processes starting at once would otherwise
 * deadlock on the AccessExclusiveLock that CREATE/ALTER take.
 */
const SCHEMA_LOCK = 48_293_711;

let ensured: Promise<void> | null = null;

/**
 * Schema setup, once per process.
 *
 * This used to run on every request, and `ALTER TABLE ... ADD COLUMN IF NOT
 * EXISTS` still takes an AccessExclusiveLock even when the column exists. Two
 * concurrent page loads then deadlocked (Postgres 40P01) and the dashboard
 * showed "a server-side exception has occurred". Memoise it here, and guard it
 * with an advisory lock for the case of a second process.
 */
export async function ensureTables(): Promise<void> {
  ensured ??= runSchema().catch((error: unknown) => {
    // Let the next request try again rather than caching a failure forever.
    ensured = null;
    throw error;
  });
  return ensured;
}

async function runSchema(): Promise<void> {
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [SCHEMA_LOCK]);
    await client.query(SCHEMA);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
