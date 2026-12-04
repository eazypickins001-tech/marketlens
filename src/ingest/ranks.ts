/**
 * Rank ingestion.
 *
 * Accepts the export shape the rank tracker produces (a JSON array per keyword)
 * and normalises it into RankFact. Empty strings and "-" become null, because
 * "not ranked" and "zero" are different facts.
 */

import type { RankFact } from '../core/opportunity.js';

function text(value: unknown): string | null {
  if (typeof value !== 'string') return typeof value === 'number' ? String(value) : null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed === '-' || trimmed.toLowerCase() === 'n/a') return null;
  return trimmed;
}

function number(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^\d.-]/g, '');
    if (cleaned.length === 0 || cleaned === '-') return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parseRankJson(input: string, now: Date = new Date()): RankFact[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const fallbackTimestamp = now.toISOString();
  const rows: RankFact[] = [];

  for (const raw of parsed) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;

    const keyword = text(row['keyword'] ?? row['query'] ?? row['term']);
    if (!keyword) continue;

    const verificationState = text(row['verificationState'] ?? row['verification_state']);
    const confidence = text(row['confidence'] ?? row['providerConfidence'] ?? row['provider_confidence']);
    const features = Array.isArray(row['serpFeatures'])
      ? row['serpFeatures'].filter((feature): feature is string => typeof feature === 'string')
      : undefined;

    rows.push({
      keyword,
      volume: number(row['volume'] ?? row['searchVolume'] ?? row['search_volume']),
      position: number(
        row['position'] ?? row['desktopPosition'] ?? row['desktop_position'] ?? row['rank'],
      ),
      url: text(row['url'] ?? row['desktopUrl'] ?? row['desktop_url'] ?? row['link']),
      capturedAt:
        text(row['capturedAt'] ?? row['checkedAt'] ?? row['checked_at']) ?? fallbackTimestamp,
      ...(verificationState ? { verificationState } : {}),
      ...(confidence ? { confidence } : {}),
      ...(features && features.length > 0 ? { serpFeatures: features } : {}),
      ...(number(row['positionMin'] ?? row['position_min']) !== null
        ? { positionMin: number(row['positionMin'] ?? row['position_min']) }
        : {}),
      ...(number(row['positionMax'] ?? row['position_max']) !== null
        ? { positionMax: number(row['positionMax'] ?? row['position_max']) }
        : {}),
    });
  }

  return rows;
}
