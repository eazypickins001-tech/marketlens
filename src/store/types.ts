/**
 * Storage contract.
 *
 * Two implementations exist because two situations exist:
 *   json      local development, no Docker, one tenant
 *   postgres  the server, and anything with more than one tenant
 *
 * Both must behave identically; the JSON implementation is the reference the
 * tests run against, and the Postgres one is verified against a real database.
 */

import type { PendingEntry, Decision } from '../confirm/decisions.js';
import type { StoredPoint } from '../state.js';

export interface Store {
  readonly kind: 'json' | 'postgres';

  /** Ascending by capturedAt, capped to a bounded history. */
  getSeries(competitorItemId: string): Promise<StoredPoint[]>;
  appendPoint(competitorItemId: string, point: StoredPoint): Promise<void>;

  getDecisions(): Promise<Decision[]>;
  recordDecision(decision: Decision): Promise<void>;

  /** Replaces the whole queue, so a confirmed pair leaves it immediately. */
  getPending(): Promise<PendingEntry[]>;
  setPending(entries: PendingEntry[]): Promise<void>;

  close(): Promise<void>;
}

export interface StoreOptions {
  kind?: 'json' | 'postgres';
  tenantKey?: string;
  databaseUrl?: string;
  statePath?: string;
  decisionsPath?: string;
  pendingPath?: string;
}

export const MAX_POINTS = 90;
