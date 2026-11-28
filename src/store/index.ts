/**
 * Store selection.
 *
 * STORE must be explicit: `json` (default) or `postgres`.
 *
 * Inferring from DATABASE_URL was a mistake — a developer copying .env.example
 * ends up with a DATABASE_URL pointing at a localhost that has no Postgres, and
 * the brief dies on ECONNREFUSED with no hint. Explicit plus a warning is
 * quieter to debug and impossible to get wrong silently.
 */

import { createJsonStore } from './json.js';
import { createPostgresStore } from './postgres.js';
import type { Store, StoreOptions } from './types.js';

export type { Store, StoreOptions } from './types.js';

export async function createStore(options: StoreOptions = {}): Promise<Store> {
  const env = process.env;
  const kind = options.kind ?? env.STORE ?? 'json';

  if (kind !== 'json' && kind !== 'postgres') {
    throw new Error(`STORE must be "json" or "postgres", got "${kind}"`);
  }

  if (kind === 'postgres') {
    const connectionString = options.databaseUrl ?? env.DATABASE_URL;
    if (!connectionString) throw new Error('STORE=postgres but DATABASE_URL is empty');
    return createPostgresStore({
      connectionString,
      tenantKey: options.tenantKey ?? env.TENANT_KEY ?? 'default',
    });
  }

  if (env.DATABASE_URL && !options.kind && !env.STORE) {
    console.warn('  note: DATABASE_URL is set but STORE is not; using JSON files. Set STORE=postgres to use it.');
  }

  return createJsonStore({
    statePath: options.statePath ?? 'data/state.json',
    decisionsPath: options.decisionsPath ?? 'data/decisions.json',
    pendingPath: options.pendingPath ?? 'data/pending.json',
  });
}
