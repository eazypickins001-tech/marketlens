import { db, tenantKey } from './db';

export interface PendingRow {
  catalogueItemId: string;
  competitorItemId: string;
  label: string;
  competitor: string;
  tier: number;
  method: string;
  confidence: number;
}

export interface ChangeRow {
  competitorItemId: string;
  title: string | null;
  price: number;
  previous: number;
  currency: string;
  capturedAt: string;
  deltaPct: number;
}

export interface SourceRow {
  url: string;
  title: string | null;
  lastPrice: number | null;
  currency: string | null;
  lastSeen: string | null;
}

export interface DashboardData {
  trackedProducts: number;
  sources: number;
  confirmed: number;
  rejected: number;
  pending: number;
  lastCapture: string | null;
  changes: ChangeRow[];
}

export async function getDashboard(): Promise<DashboardData> {
  const tenant = tenantKey();

  const [counts, pending, changes] = await Promise.all([
    db().query<{
      tracked: string;
      sources: string;
      confirmed: string;
      rejected: string;
      last_capture: Date | null;
    }>(
      `SELECT
         (SELECT count(DISTINCT competitor_item_id) FROM price_observation WHERE tenant_key = $1) AS tracked,
         (SELECT count(DISTINCT competitor_item_id) FROM price_observation WHERE tenant_key = $1) AS sources,
         (SELECT count(*) FROM match_decision WHERE tenant_key = $1 AND status = 'confirmed') AS confirmed,
         (SELECT count(*) FROM match_decision WHERE tenant_key = $1 AND status = 'rejected' AND competitor_item_id <> '') AS rejected,
         (SELECT max(captured_at) FROM price_observation WHERE tenant_key = $1) AS last_capture`,
      [tenant],
    ),
    db().query<{ count: string }>(`SELECT count(*) AS count FROM match_pending WHERE tenant_key = $1`, [tenant]),
    db().query<{
      competitor_item_id: string;
      title: string | null;
      price: string;
      previous: string;
      currency: string;
      captured_at: Date;
    }>(
      `WITH series AS (
         SELECT competitor_item_id, title, price, currency, captured_at,
                lag(price) OVER (PARTITION BY competitor_item_id ORDER BY captured_at) AS previous
           FROM price_observation
          WHERE tenant_key = $1
       )
       SELECT competitor_item_id, title, price, previous, currency, captured_at
         FROM series
        WHERE previous IS NOT NULL AND price <> previous
        ORDER BY captured_at DESC
        LIMIT 8`,
      [tenant],
    ),
  ]);

  const row = counts.rows[0];

  return {
    trackedProducts: Number(row?.tracked ?? 0),
    sources: Number(row?.sources ?? 0),
    confirmed: Number(row?.confirmed ?? 0),
    rejected: Number(row?.rejected ?? 0),
    pending: Number(pending.rows[0]?.count ?? 0),
    lastCapture: row?.last_capture ? new Date(row.last_capture).toISOString() : null,
    changes: changes.rows.map((change) => {
      const price = Number(change.price);
      const previous = Number(change.previous);
      return {
        competitorItemId: change.competitor_item_id,
        title: change.title,
        price,
        previous,
        currency: change.currency,
        capturedAt: new Date(change.captured_at).toISOString(),
        deltaPct: previous === 0 ? 0 : ((price - previous) / previous) * 100,
      };
    }),
  };
}

export async function getPending(): Promise<PendingRow[]> {
  const result = await db().query<{
    catalogue_item_id: string;
    competitor_item_id: string;
    label: string;
    competitor: string;
    tier: number;
    method: string;
    confidence: string;
  }>(
    `SELECT catalogue_item_id, competitor_item_id, label, competitor, tier, method, confidence
       FROM match_pending
      WHERE tenant_key = $1
      ORDER BY (method = 'unmatched') DESC, label ASC`,
    [tenantKey()],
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
}

export async function getSources(): Promise<SourceRow[]> {
  const result = await db().query<{
    competitor_item_id: string;
    title: string | null;
    price: string | null;
    currency: string | null;
    captured_at: Date | null;
  }>(
    `SELECT DISTINCT ON (competitor_item_id)
            competitor_item_id, title, price, currency, captured_at
       FROM price_observation
      WHERE tenant_key = $1
      ORDER BY competitor_item_id, captured_at DESC`,
    [tenantKey()],
  );

  return result.rows.map((row) => ({
    url: row.competitor_item_id,
    title: row.title,
    lastPrice: row.price === null ? null : Number(row.price),
    currency: row.currency,
    lastSeen: row.captured_at ? new Date(row.captured_at).toISOString() : null,
  }));
}
