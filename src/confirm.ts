/**
 * Confirm queue CLI.
 *
 *   node dist/src/confirm.js list
 *   node dist/src/confirm.js approve 2
 *   node dist/src/confirm.js reject 2 "pack size differs"
 *   node dist/src/confirm.js link 3 1          # attach unmatched row 3 to source 1
 *   node dist/src/confirm.js ignore 3          # stop asking about this row
 *
 * Works against the JSON store or Postgres.
 */

import { existsSync, readFileSync } from 'node:fs';

import type { PendingEntry } from './confirm/decisions.js';
import { IGNORE_COMPETITOR, type SourceRef } from './core/link.js';
import { createStore } from './store/index.js';

const SOURCES_PATH = process.env.SOURCES_PATH ?? 'data/sources.json';

function loadSources(): SourceRef[] {
  if (!existsSync(SOURCES_PATH)) return [];
  try {
    const parsed: unknown = JSON.parse(readFileSync(SOURCES_PATH, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (row): row is SourceRef =>
        !!row && typeof row === 'object' && typeof (row as SourceRef).url === 'string',
    );
  } catch {
    return [];
  }
}

function describe(entry: PendingEntry, index: number): string {
  if (entry.method === 'unmatched') {
    return `  ${index}. ${entry.label}\n     UNMATCHED - no competitor page could be identified\n`;
  }
  return (
    `  ${index}. ${entry.label}\n` +
    `     vs ${entry.competitor}\n` +
    `     tier ${entry.tier} | ${entry.method} | confidence ${entry.confidence.toFixed(2)}\n`
  );
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // --tenant selects which tenant's queue this invocation acts on.
  const tenantFlag = args.indexOf('--tenant');
  if (tenantFlag >= 0) {
    const value = args[tenantFlag + 1];
    if (value) process.env.TENANT_KEY = value;
    args.splice(tenantFlag, 2);
  }

  const [command = 'list', rawIndex, extra] = args;

  const store = await createStore({
    ...(process.env.DECISIONS_PATH ? { decisionsPath: process.env.DECISIONS_PATH } : {}),
    ...(process.env.PENDING_PATH ? { pendingPath: process.env.PENDING_PATH } : {}),
  });

  try {
    const pending = await store.getPending();

    if (command === 'list') {
      if (pending.length === 0) {
        console.log('Nothing is awaiting confirmation.');
        return;
      }
      const sources = loadSources();
      console.log(`${pending.length} item(s) need a decision:\n`);
      pending.forEach((entry, position) => console.log(describe(entry, position + 1)));
      if (sources.length > 0) {
        console.log('Sources used in the last run:');
        sources.forEach((source, position) => console.log(`  ${position + 1}. ${source.name} - ${source.url}`));
        console.log('\nCommands: approve <n> | reject <n> "reason" | link <n> <source> | ignore <n>');
      } else {
        console.log('\nCommands: approve <n> | reject <n> "reason" | ignore <n>');
      }
      return;
    }

    const index = Number(rawIndex);
    if (!Number.isInteger(index) || index < 1 || index > pending.length) {
      throw new Error(`pick a number between 1 and ${pending.length}`);
    }

    const entry = pending[index - 1];
    if (!entry) throw new Error(`no pending item at position ${index}`);
    const remaining = () => pending.filter((_, position) => position !== index - 1);

    if (command === 'ignore') {
      await store.recordDecision({
        catalogueItemId: entry.catalogueItemId,
        competitorItemId: IGNORE_COMPETITOR,
        status: 'rejected',
        reason: 'ignored by operator',
        decidedAt: new Date().toISOString(),
      });
      await store.setPending(remaining());
      console.log(`Ignored: ${entry.label}. It will not be offered again.`);
      return;
    }

    if (command === 'link') {
      const sources = loadSources();
      if (sources.length === 0) {
        throw new Error(`no sources recorded; run the brief once so ${SOURCES_PATH} exists`);
      }
      const sourceIndex = Number(extra);
      if (!Number.isInteger(sourceIndex) || sourceIndex < 1 || sourceIndex > sources.length) {
        throw new Error(`pick a source between 1 and ${sources.length}`);
      }
      const source = sources[sourceIndex - 1];
      if (!source) throw new Error(`no source at position ${sourceIndex}`);

      await store.recordDecision({
        catalogueItemId: entry.catalogueItemId,
        competitorItemId: source.url,
        status: 'confirmed',
        reason: `linked manually to ${source.name}`,
        decidedAt: new Date().toISOString(),
      });
      await store.setPending(remaining());
      console.log(`Linked: ${entry.label} -> ${source.name}`);
      console.log(`${remaining().length} item(s) still pending. Re-run the brief to apply.`);
      return;
    }

    if (entry.method === 'unmatched') {
      throw new Error(
        'this item has no competitor page yet - use "link <n> <source>" or "ignore <n>"',
      );
    }

    if (command !== 'approve' && command !== 'reject') {
      throw new Error(`unknown command "${command}" - use list, approve, reject, link or ignore`);
    }

    await store.recordDecision({
      catalogueItemId: entry.catalogueItemId,
      competitorItemId: entry.competitorItemId,
      status: command === 'approve' ? 'confirmed' : 'rejected',
      ...(command === 'reject' && extra ? { reason: extra } : {}),
      decidedAt: new Date().toISOString(),
    });

    await store.setPending(remaining());
    console.log(`${command === 'approve' ? 'Confirmed' : 'Rejected'}: ${entry.label} vs ${entry.competitor}`);
    console.log(`${remaining().length} item(s) still pending. Re-run the brief to apply.`);
  } finally {
    await store.close();
  }
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(`FAILED: ${detail || '(no message)'}`);
  process.exitCode = 1;
});
