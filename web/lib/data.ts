import { db } from './db';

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

export async function getDashboard(tenant: string): Promise<DashboardData> {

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

export async function getPending(tenant: string): Promise<PendingRow[]> {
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
}

export async function getSources(tenant: string): Promise<SourceRow[]> {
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
    [tenant],
  );

  return result.rows.map((row) => ({
    url: row.competitor_item_id,
    title: row.title,
    lastPrice: row.price === null ? null : Number(row.price),
    currency: row.currency,
    lastSeen: row.captured_at ? new Date(row.captured_at).toISOString() : null,
  }));
}

export interface BriefSummary {
  id: string;
  createdAt: string;
  summary: string | null;
}

export interface BriefRecord extends BriefSummary {
  html: string;
}

export async function getBriefSummaries(tenant: string, limit = 20): Promise<BriefSummary[]> {
  const result = await db().query<{ id: string; created_at: Date; summary: string | null }>(
    `SELECT id, created_at, summary
       FROM web_brief
      WHERE tenant_key = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [tenant, limit],
  );

  return result.rows.map((row) => ({
    id: String(row.id),
    createdAt: new Date(row.created_at).toISOString(),
    summary: row.summary,
  }));
}

export async function getBrief(tenant: string, id: string): Promise<BriefRecord | null> {
  const result = await db().query<{
    id: string;
    created_at: Date;
    summary: string | null;
    html: string;
  }>(
    `SELECT id, created_at, summary, html
       FROM web_brief
      WHERE tenant_key = $1 AND id = $2`,
    [tenant, id],
  );

  const row = result.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    createdAt: new Date(row.created_at).toISOString(),
    summary: row.summary,
    html: row.html,
  };
}

export type CompetitorStatus = 'confirmed' | 'pending' | 'rejected' | 'untracked';

export interface CompetitorRow extends SourceRow {
  status: CompetitorStatus;
}

export async function getCompetitors(tenant: string): Promise<CompetitorRow[]> {
  const [sources, decisions, pending] = await Promise.all([
    getSources(tenant),
    db().query<{ competitor_item_id: string; status: string }>(
      `SELECT competitor_item_id, status FROM match_decision WHERE tenant_key = $1`,
      [tenant],
    ),
    db().query<{ competitor_item_id: string }>(
      `SELECT DISTINCT competitor_item_id FROM match_pending WHERE tenant_key = $1`,
      [tenant],
    ),
  ]);

  const confirmed = new Set<string>();
  const rejected = new Set<string>();
  for (const row of decisions.rows) {
    if (row.status === 'confirmed') confirmed.add(row.competitor_item_id);
    if (row.status === 'rejected') rejected.add(row.competitor_item_id);
  }
  const waiting = new Set(pending.rows.map((row) => row.competitor_item_id));

  return sources.map((source) => ({
    ...source,
    status: confirmed.has(source.url)
      ? 'confirmed'
      : waiting.has(source.url)
        ? 'pending'
        : rejected.has(source.url)
          ? 'rejected'
          : 'untracked',
  }));
}
