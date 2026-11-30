/**
 * Effective limits for a tenant.
 *
 * A plan sets the baseline; an admin override replaces a single number without
 * changing the plan. Overrides exist for support ("this customer imported 600
 * rows before we fixed their plan"), not as a quiet price change.
 *
 * Deliberately free of the plans module so the test runner can load it without
 * a bundler.
 */

export interface Limits {
  competitors: number;
  catalogueRows: number;
}

export interface Override {
  competitors?: number | null;
  catalogueRows?: number | null;
}

export function resolveLimits(base: Limits, override: Override = {}): Limits {
  return {
    competitors: positiveOr(override.competitors, base.competitors),
    catalogueRows: positiveOr(override.catalogueRows, base.catalogueRows),
  };
}

function positiveOr(value: number | null | undefined, fallback: number): number {
  if (value === null || value === undefined) return fallback;
  if (!Number.isFinite(value) || value < 0) return fallback;
  return Math.floor(value);
}

/** Parses a form field into an override value: blank clears it. */
export function parseOverride(raw: FormDataEntryValue | null): number | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.floor(parsed);
}

export function planIdOf(value: string): 'starter' | 'growth' | 'agency' | null {
  return value === 'starter' || value === 'growth' || value === 'agency' ? value : null;
}
