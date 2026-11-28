/**
 * Human decisions about matches (ADR-011).
 *
 * A confirmed pair becomes authoritative: it alerts even if the matcher would
 * never have proposed it. A rejected pair is never offered again.
 *
 * Stored as JSON until Postgres is wired in.
 */

export type DecisionStatus = 'confirmed' | 'rejected';

export interface Decision {
  catalogueItemId: string;
  competitorItemId: string;
  status: DecisionStatus;
  reason?: string;
  decidedAt: string;
}

export type DecisionStore = Decision[];

/** One row the customer still has to rule on. */
export interface PendingEntry {
  catalogueItemId: string;
  competitorItemId: string;
  label: string;
  competitor: string;
  tier: number;
  method: string;
  confidence: number;
}

/**
 * Unambiguous pair key. A plain "a|b" separator collides: key("a|b","c") equals
 * key("a","b|c"). JSON encoding cannot collide because it escapes the quoting.
 */
export function pairKey(catalogueItemId: string, competitorItemId: string): string {
  return JSON.stringify([catalogueItemId, competitorItemId]);
}

export function loadDecisions(text: string | null): DecisionStore {
  const clean = stripBom(text);
  if (clean.length === 0) return [];
  try {
    const parsed: unknown = JSON.parse(clean);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isDecision);
  } catch {
    return [];
  }
}

export function saveDecisions(store: DecisionStore): string {
  return `${JSON.stringify(store, null, 2)}\n`;
}

/** Pure: replace any existing decision for the same pair. */
export function upsertDecision(store: DecisionStore, next: Decision): DecisionStore {
  const key = pairKey(next.catalogueItemId, next.competitorItemId);
  return [
    ...store.filter((entry) => pairKey(entry.catalogueItemId, entry.competitorItemId) !== key),
    next,
  ];
}

export function findDecision(
  store: DecisionStore,
  catalogueItemId: string,
  competitorItemId: string,
): Decision | undefined {
  const key = pairKey(catalogueItemId, competitorItemId);
  return store.find((entry) => pairKey(entry.catalogueItemId, entry.competitorItemId) === key);
}

export function loadPending(text: string | null): PendingEntry[] {
  const clean = stripBom(text);
  if (clean.length === 0) return [];
  try {
    const parsed: unknown = JSON.parse(clean);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isPending);
  } catch {
    return [];
  }
}

/**
 * PowerShell's `Set-Content -Encoding utf8` and Notepad both prepend a BOM.
 * JSON.parse rejects it, which made hand-edited files silently read as empty.
 */
function stripBom(text: string | null): string {
  if (!text) return '';
  const clean = text.replace(/^\uFEFF/, '').trim();
  return clean;
}

export function savePending(entries: PendingEntry[]): string {
  return `${JSON.stringify(entries, null, 2)}\n`;
}

function isDecision(value: unknown): value is Decision {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry['catalogueItemId'] === 'string' &&
    typeof entry['competitorItemId'] === 'string' &&
    (entry['status'] === 'confirmed' || entry['status'] === 'rejected') &&
    typeof entry['decidedAt'] === 'string'
  );
}

function isPending(value: unknown): value is PendingEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry['catalogueItemId'] === 'string' && typeof entry['competitorItemId'] === 'string'
  );
}
