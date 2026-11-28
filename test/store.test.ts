import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createJsonStore } from '../src/store/json.js';
import { createStore } from '../src/store/index.js';
import type { Store } from '../src/store/types.js';

function tempStore(): { store: Store; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'marketlens-'));
  return {
    dir,
    store: createJsonStore({
      statePath: join(dir, 'state.json'),
      decisionsPath: join(dir, 'decisions.json'),
      pendingPath: join(dir, 'pending.json'),
    }),
  };
}

const point = (price: number, capturedAt: string) => ({
  price,
  currency: 'RWF',
  inStock: true,
  capturedAt,
});

test('price series are ordered and survive a new store instance', async () => {
  const { store, dir } = tempStore();
  try {
    await store.appendPoint('u1', point(2000, '2026-11-02T00:00:00.000Z'));
    await store.appendPoint('u1', point(1000, '2026-11-01T00:00:00.000Z'));

    const reopened = createJsonStore({
      statePath: join(dir, 'state.json'),
      decisionsPath: join(dir, 'decisions.json'),
      pendingPath: join(dir, 'pending.json'),
    });
    const series = await reopened.getSeries('u1');
    assert.deepEqual(
      series.map((p) => p.price),
      [1000, 2000],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('history is capped at the store limit', async () => {
  const { store, dir } = tempStore();
  try {
    for (let day = 1; day <= 95; day += 1) {
      await store.appendPoint('u1', point(day * 100, `2026-01-${String(day).padStart(2, '0')}T00:00:00.000Z`));
    }
    const series = await store.getSeries('u1');
    assert.equal(series.length, 90);
    assert.equal(series.at(-1)!.price, 9500);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('decisions upsert and persist', async () => {
  const { store, dir } = tempStore();
  try {
    await store.recordDecision({
      catalogueItemId: 'sku:A',
      competitorItemId: 'https://rival.rw/a',
      status: 'rejected',
      reason: 'pack size',
      decidedAt: '2026-11-28T00:00:00.000Z',
    });
    await store.recordDecision({
      catalogueItemId: 'sku:A',
      competitorItemId: 'https://rival.rw/a',
      status: 'confirmed',
      decidedAt: '2026-11-29T00:00:00.000Z',
    });

    const decisions = await store.getDecisions();
    assert.equal(decisions.length, 1);
    assert.equal(decisions[0]!.status, 'confirmed');
    assert.equal(decisions[0]!.reason, undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('setPending replaces the whole queue', async () => {
  const { store, dir } = tempStore();
  try {
    const row = {
      catalogueItemId: 'sku:A',
      competitorItemId: 'https://rival.rw/a',
      label: 'A',
      competitor: 'B',
      tier: 3,
      method: 'brand+title+price',
      confidence: 0.8,
    };
    await store.setPending([row]);
    assert.equal((await store.getPending()).length, 1);

    await store.setPending([]);
    assert.equal((await store.getPending()).length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('STORE defaults to json even when DATABASE_URL is present, and postgres needs a URL', async () => {
  const previous = { STORE: process.env.STORE, DATABASE_URL: process.env.DATABASE_URL };
  delete process.env.STORE;
  process.env.DATABASE_URL = 'postgres://user:secret@127.0.0.1:5433/marketlens';

  try {
    const store = await createStore({
      statePath: join(tmpdir(), 'marketlens-x', 'state.json'),
      decisionsPath: join(tmpdir(), 'marketlens-x', 'decisions.json'),
      pendingPath: join(tmpdir(), 'marketlens-x', 'pending.json'),
    });
    assert.equal(store.kind, 'json', 'a stray DATABASE_URL must not silently select Postgres');

    delete process.env.DATABASE_URL;
    await assert.rejects(() => createStore({ kind: 'postgres' }), /DATABASE_URL/);
  } finally {
    if (previous.STORE !== undefined) process.env.STORE = previous.STORE;
    if (previous.DATABASE_URL !== undefined) process.env.DATABASE_URL = previous.DATABASE_URL;
    else delete process.env.DATABASE_URL;
  }
});
