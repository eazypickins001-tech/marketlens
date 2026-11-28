/**
 * Price history store: plain JSON on disk.
 *
 * Deliberately not a database yet. The brief needs at least two observations
 * before any rule can fire, so this exists to make the second run meaningful.
 * The Postgres schema (db/001_init.sql) is the destination.
 */

export interface StoredPoint {
  price: number;
  currency: string;
  inStock: boolean;
  capturedAt: string;
  /** Identity captured with the observation, so an offline run can still match. */
  title?: string;
  brand?: string | null;
}

export type PriceStore = Record<string, StoredPoint[]>;

export const MAX_POINTS_PER_KEY = 90;

export function emptyStore(): PriceStore {
  return {};
}

export function loadStore(text: string | null): PriceStore {
  const clean = (text ?? '').replace(/^\uFEFF/, '').trim();
  if (clean.length === 0) return {};
  try {
    const parsed: unknown = JSON.parse(clean);
    return isStore(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveStore(store: PriceStore): string {
  return `${JSON.stringify(store, null, 2)}\n`;
}

/** Pure: returns a new store with the point appended and old points dropped. */
export function appendPoint(
  store: PriceStore,
  key: string,
  point: StoredPoint,
  maxPoints = MAX_POINTS_PER_KEY,
): PriceStore {
  const existing = store[key] ?? [];
  const next = [...existing, point].slice(-maxPoints);
  return { ...store, [key]: next };
}

export function getSeries(store: PriceStore, key: string): StoredPoint[] {
  return store[key] ?? [];
}

function isStore(value: unknown): value is PriceStore {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every((entry) => Array.isArray(entry));
}
