/**
 * Confirm queue CLI.
 *
 *   node dist/src/confirm.js list
 *   node dist/src/confirm.js approve 2
 *   node dist/src/confirm.js reject 2 "pack size differs"
 *
 * Reads the queue written by the last brief run, records a decision, and tells
 * you to re-run the brief. Works against the JSON store or Postgres.
 */

import { createStore } from './store/index.js';

async function main(): Promise<void> {
  const [command = 'list', rawIndex, ...reasonParts] = process.argv.slice(2);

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
      console.log(`${pending.length} pair(s) need a decision:\n`);
      pending.forEach((entry, index) => {
        console.log(`  ${index + 1}. ${entry.label}`);
        console.log(`     â†” ${entry.competitor}`);
        console.log(`     tier ${entry.tier} Â· ${entry.method} Â· confidence ${entry.confidence.toFixed(2)}\n`);
      });
      console.log('Approve: Â« confirm.js approve <n> Â»   Reject: Â« confirm.js reject <n> "reason" Â»');
      return;
    }

    if (command !== 'approve' && command !== 'reject') {
      throw new Error(`unknown command "${command}" â€” use list, approve or reject`);
    }

    const index = Number(rawIndex);
    if (!Number.isInteger(index) || index < 1 || index > pending.length) {
      throw new Error(`pick a number between 1 and ${pending.length}`);
    }

    const entry = pending[index - 1];
    if (!entry) throw new Error(`no pending entry at position ${index}`);

    await store.recordDecision({
      catalogueItemId: entry.catalogueItemId,
      competitorItemId: entry.competitorItemId,
      status: command === 'approve' ? 'confirmed' : 'rejected',
      ...(command === 'reject' && reasonParts.length > 0 ? { reason: reasonParts.join(' ') } : {}),
      decidedAt: new Date().toISOString(),
    });

    // The resolved pair leaves the queue immediately.
    const remaining = pending.filter((_, position) => position !== index - 1);
    await store.setPending(remaining);

    console.log(`${command === 'approve' ? 'Confirmed' : 'Rejected'}: ${entry.label} â†” ${entry.competitor}`);
    console.log(`${remaining.length} pair(s) still pending. Re-run the brief to apply.`);
  } finally {
    await store.close();
  }
}

main().catch((error: unknown) => {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(`FAILED: ${detail || '(no message)'}`);
  process.exitCode = 1;
});
