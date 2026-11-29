/**
 * Postgres store.
 *
 * Applies its own DDL at start-up (idempotent), so there is no separate
 * migration step to forget. The statements mirror db/002_pipeline.sql.
 */

import { Pool } from 'pg';

import type { Decision, PendingEntry } from '../confirm/decisions.js';
import type { StoredPoint } from '../state.js';
import { MAX_POINTS, type Store } from './types.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS price_observation (
  tenant_key          TEXT NOT NULL,
  competitor_item_id  TEXT NOT NULL,
  price               NUMERIC(14, 2) NOT NULL,
  currency            TEXT NOT NULL,
  in_stock            BOOLEAN NOT NULL DEFAULT true,
  title               TEXT,
  brand               TEXT,
  captured_at         TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_key, competitor_item_id, captured_at)
);
CREATE INDEX IF NOT EXISTS price_observation_series_idx
  ON price_observation (tenant_key, competitor_item_id, captured_at DESC);
CREATE TABLE IF NOT EXISTS match_decision (
  tenant_key          TEXT NOT NULL,
  catalogue_item_id   TEXT NOT NULL,
  competitor_item_id  TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('confirmed', 'rejected')),
  reason              TEXT,
  decided_at          TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_key, catalogue_item_id, competitor_item_id)
);
CREATE TABLE IF NOT EXISTS match_pending (
  tenant_key          TEXT NOT NULL,
  catalogue_item_id   TEXT NOT NULL,
  competitor_item_id  TEXT NOT NULL,
  label               TEXT NOT NULL,
  competitor          TEXT NOT NULL,
  tier                SMALLINT NOT NULL,
  method              TEXT NOT NULL,
  confidence          NUMERIC(4, 3) NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_key, catalogue_item_id, competitor_item_id)
);
`;

export interface PostgresStoreOptions {
  connectionString: string;
  tenantKey: string;
}

interface ObservationRow {
  price: string | number;
  currency: string;
  in_stock: boolean;
  captured_at: Date | string;
  title: string | null;
  brand: string | null;
}

export async function createPostgresStore(options: PostgresStoreOptions): Promise<Store> {
  const pool = new Pool({ connectionString: options.connectionString, max: 4 });
  const tenant = options.tenantKey;

  try {
    await pool.query(SCHEMA);
  } catch (error) {
    await pool.end().catch(() => undefined);
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `cannot reach Postgres at ${describeTarget(options.connectionString)}: ${reason || 'connection failed'}. ` +
        'Is the database running? Is STORE correct?',
    );
  }

  return {
    kind: 'postgres',

    async getSeries(competitorItemId: string): Promise<StoredPoint[]> {
      const result = await pool.query<ObservationRow>(
        `SELECT price, currency, in_stock, captured_at, title, brand
           FROM price_observation
          WHERE tenant_key = $1 AND competitor_item_id = $2
          ORDER BY captured_at ASC`,
        [tenant, competitorItemId],
      );
      return result.rows.map(toPoint);
    },

    async appendPoint(competitorItemId: string, point: StoredPoint): Promise<void> {
      await pool.query(
        `INSERT INTO price_observation
           (tenant_key, competitor_item_id, price, currency, in_stock, title, brand, captured_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (tenant_key, competitor_item_id, captured_at) DO UPDATE
           SET price = EXCLUDED.price,
               currency = EXCLUDED.currency,
               in_stock = EXCLUDED.in_stock,
               title = EXCLUDED.title,
               brand = EXCLUDED.brand`,
        [
          tenant,
          competitorItemId,
          point.price,
          point.currency,
          point.inStock,
          point.title ?? null,
          point.brand ?? null,
          point.capturedAt,
        ],
      );

      // Bounded history, same rule as the JSON store.
      await pool.query(
        `DELETE FROM price_observation p
          USING (
            SELECT captured_at
              FROM price_observation
             WHERE tenant_key = $1 AND competitor_item_id = $2
             ORDER BY captured_at DESC
            OFFSET $3
          ) old
          WHERE p.tenant_key = $1
            AND p.competitor_item_id = $2
            AND p.captured_at = old.captured_at`,
        [tenant, competitorItemId, MAX_POINTS],
      );
    },

    async getDecisions(): Promise<Decision[]> {
      const result = await pool.query<{
        catalogue_item_id: string;
        competitor_item_id: string;
        status: 'confirmed' | 'rejected';
        reason: string | null;
        decided_at: Date | string;
      }>(
        `SELECT catalogue_item_id, competitor_item_id, status, reason, decided_at
           FROM match_decision
          WHERE tenant_key = $1`,
        [tenant],
      );

      return result.rows.map((row) => ({
        catalogueItemId: row.catalogue_item_id,
        competitorItemId: row.competitor_item_id,
        status: row.status,
        ...(row.reason ? { reason: row.reason } : {}),
        decidedAt: toIso(row.decided_at),
      }));
    },

    async recordDecision(decision: Decision): Promise<void> {
      await pool.query(
        `INSERT INTO match_decision
           (tenant_key, catalogue_item_id, competitor_item_id, status, reason, decided_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (tenant_key, catalogue_item_id, competitor_item_id) DO UPDATE
           SET status = EXCLUDED.status,
               reason = EXCLUDED.reason,
               decided_at = EXCLUDED.decided_at`,
        [
          tenant,
          decision.catalogueItemId,
          decision.competitorItemId,
          decision.status,
          decision.reason ?? null,
          decision.decidedAt,
        ],
      );
    },

    async getPending(): Promise<PendingEntry[]> {
      const result = await pool.query<{
        catalogue_item_id: string;
        competitor_item_id: string;
        label: string;
        competitor: string;
        tier: number;
        method: string;
        confidence: string | number;
      }>(
        `SELECT catalogue_item_id, competitor_item_id, label, competitor, tier, method, confidence
           FROM match_pending
          WHERE tenant_key = $1
          ORDER BY label ASC`,
        [tenant],
      );

      return result.rows.map((row) => ({
        catalogueItemId: row.catalogue_item_id,
        competitorItemId: row.competitor_item_id,
        label: row.label,
        competitor: row.competitor,
        tier: Number(row.tier),
        method: row.method,
        confidence: Number(row.confidence),
      }));
    },

    async setPending(entries: PendingEntry[]): Promise<void> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('DELETE FROM match_pending WHERE tenant_key = $1', [tenant]);
        for (const entry of entries) {
          await client.query(
            `INSERT INTO match_pending
               (tenant_key, catalogue_item_id, competitor_item_id, label, competitor, tier, method, confidence)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              tenant,
              entry.catalogueItemId,
              entry.competitorItemId,
              entry.label,
              entry.competitor,
              entry.tier,
              entry.method,
              entry.confidence,
            ],
          );
        }
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },

    async close(): Promise<void> {
      await pool.end();
    },
  };
}

function toPoint(row: ObservationRow): StoredPoint {
  return {
    price: Number(row.price),
    currency: row.currency,
    inStock: row.in_stock,
    capturedAt: toIso(row.captured_at),
    ...(row.title ? { title: row.title } : {}),
    ...(row.brand !== null ? { brand: row.brand } : {}),
  };
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

/** Host and database only - never echo credentials into logs. */
function describeTarget(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    return `${url.hostname}:${url.port || '5432'}${url.pathname}`;
  } catch {
    return '(unparseable DATABASE_URL)';
  }
}
