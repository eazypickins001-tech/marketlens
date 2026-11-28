/**
 * Confirm queue CLI.
 *
 *   node dist/src/confirm.js list
 *   node dist/src/confirm.js approve 2
 *   node dist/src/confirm.js reject 2 "pack size differs"
 *
 * Reads the pending list written by the last brief run, records a decision, and
 * tells you to re-run the brief.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import {
  loadDecisions,
  loadPending,
  saveDecisions,
  upsertDecision,
  type DecisionStore,
} from './confirm/decisions.js';

const PENDING_PATH = process.env.PENDING_PATH ?? 'data/pending.json';
const DECISIONS_PATH = process.env.DECISIONS_PATH ?? 'data/decisions.json';

function readFile(path: string): string | null {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

function main(): void {
  const [command = 'list', rawIndex, ...reasonParts] = process.argv.slice(2);
  const pending = loadPending(readFile(PENDING_PATH));

  if (command === 'list') {
    if (pending.length === 0) {
      console.log('Nothing is awaiting confirmation.');
      return;
    }
    console.log(`${pending.length} pair(s) need a decision:\n`);
    pending.forEach((entry, index) => {
      console.log(`  ${index + 1}. ${entry.label}`);
      console.log(`     ↔ ${entry.competitor}`);
      console.log(`     tier ${entry.tier} · ${entry.method} · confidence ${entry.confidence.toFixed(2)}\n`);
    });
    console.log('Approve: « confirm.js approve <n> »   Reject: « confirm.js reject <n> "reason" »');
    return;
  }

  if (command !== 'approve' && command !== 'reject') {
    throw new Error(`unknown command "${command}" — use list, approve or reject`);
  }

  const index = Number(rawIndex);
  if (!Number.isInteger(index) || index < 1 || index > pending.length) {
    throw new Error(`pick a number between 1 and ${pending.length}`);
  }

  const entry = pending[index - 1];
  if (!entry) throw new Error(`no pending entry at position ${index}`);

  const decisions: DecisionStore = loadDecisions(readFile(DECISIONS_PATH));
  const next = upsertDecision(decisions, {
    catalogueItemId: entry.catalogueItemId,
    competitorItemId: entry.competitorItemId,
    status: command === 'approve' ? 'confirmed' : 'rejected',
    ...(command === 'reject' && reasonParts.length > 0 ? { reason: reasonParts.join(' ') } : {}),
    decidedAt: new Date().toISOString(),
  });

  writeFileSync(DECISIONS_PATH, saveDecisions(next), 'utf8');

  // The resolved pair leaves the queue immediately.
  const remaining = pending.filter((_, position) => position !== index - 1);
  writeFileSync(PENDING_PATH, `${JSON.stringify(remaining, null, 2)}\n`, 'utf8');

  console.log(`${command === 'approve' ? 'Confirmed' : 'Rejected'}: ${entry.label} ↔ ${entry.competitor}`);
  console.log(`${remaining.length} pair(s) still pending. Re-run the brief to apply.`);
}

try {
  main();
} catch (error: unknown) {
  console.error(`FAILED: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
