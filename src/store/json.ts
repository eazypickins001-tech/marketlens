/**
 * JSON store: the local-development implementation.
 *
 * Writes are atomic (temp file + rename) so a crash mid-write cannot leave a
 * half-written state file that silently reads as empty.
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import {
  loadDecisions,
  loadPending,
  saveDecisions,
  upsertDecision,
  type Decision,
  type PendingEntry,
} from '../confirm/decisions.js';
import { appendPoint, getSeries, loadStore, saveStore, type StoredPoint } from '../state.js';
import { MAX_POINTS, type Store } from './types.js';

export interface JsonStoreOptions {
  statePath: string;
  decisionsPath: string;
  pendingPath: string;
}

export function createJsonStore(options: JsonStoreOptions): Store {
  return {
    kind: 'json',

    async getSeries(competitorItemId: string): Promise<StoredPoint[]> {
      // The contract is ascending by capturedAt; Postgres gets this from ORDER BY,
      // so the file store has to do it explicitly. Rules assume the last point is current.
      return getSeries(readStore(options.statePath), competitorItemId)
        .slice()
        .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
    },

    async appendPoint(competitorItemId: string, point: StoredPoint): Promise<void> {
      const next = appendPoint(readStore(options.statePath), competitorItemId, point, MAX_POINTS);
      writeAtomic(options.statePath, saveStore(next));
    },

    async getDecisions(): Promise<Decision[]> {
      return loadDecisions(readText(options.decisionsPath));
    },

    async recordDecision(decision: Decision): Promise<void> {
      const next = upsertDecision(loadDecisions(readText(options.decisionsPath)), decision);
      writeAtomic(options.decisionsPath, saveDecisions(next));
    },

    async getPending(): Promise<PendingEntry[]> {
      return loadPending(readText(options.pendingPath));
    },

    async setPending(entries: PendingEntry[]): Promise<void> {
      writeAtomic(options.pendingPath, `${JSON.stringify(entries, null, 2)}\n`);
    },

    async close(): Promise<void> {
      // Nothing to release.
    },
  };
}

function readText(path: string): string | null {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

function readStore(path: string) {
  return loadStore(readText(path));
}

function writeAtomic(path: string, contents: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.tmp`;
  writeFileSync(temp, contents, 'utf8');
  renameSync(temp, path);
}
