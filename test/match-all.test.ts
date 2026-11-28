import test from 'node:test';
import assert from 'node:assert/strict';
import { matchCatalogue } from '../src/core/match-all.js';
import type { CatalogueItem, CompetitorItem } from '../src/types.js';

const item = (over: Partial<CatalogueItem>): CatalogueItem => ({
  id: 'x',
  brand: null,
  title: '',
  price: 1000,
  currency: 'RWF',
  ...over,
});

const comp = (over: Partial<CompetitorItem>): CompetitorItem => ({
  id: 'c',
  competitorId: 'cc',
  url: 'https://rival.rw/p',
  brand: null,
  title: '',
  price: 1000,
  currency: 'RWF',
  inStock: true,
  capturedAt: '2026-11-28T06:00:00Z',
  ...over,
});

test('sorts a catalogue into auto, ambiguous and unmatched', () => {
  const items: CatalogueItem[] = [
    item({ id: 'A', sku: 'A', brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black', price: 200000 }),
    item({ id: 'B', sku: 'B', brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black', price: 200000 }),
    item({ id: 'C', sku: 'C', brand: 'Coca-Cola', title: 'Coca-Cola 500ml', price: 1000 }),
    item({ id: 'D', sku: 'D', brand: 'Acme', title: 'Acme Widget Deluxe', price: 2500 }),
  ];

  const competitors: CompetitorItem[] = [
    comp({ id: 'X', brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black Phone', price: 195000 }),
    comp({ id: 'Y', brand: 'Coca-Cola', title: 'Coca Cola 500 ML', price: 1200 }),
  ];

  const batch = matchCatalogue(items, competitors);

  assert.equal(batch.counts.auto, 1, 'only the exact brand+title pair auto-accepts');
  assert.equal(batch.counts.ambiguous, 2, 'both Samsung rows collide on one competitor page');
  assert.equal(batch.counts.unmatched, 1);

  assert.ok(batch.matches.every((m) => m.status === 'auto'));
  assert.ok(batch.ambiguous.every((m) => m.status === 'pending'));
  assert.ok(batch.ambiguous.every((m) => m.method === 'collision'));
  assert.equal(batch.unmatched[0]!.id, 'D');
});

test('never emits an auto match for a tier 3 candidate', () => {
  const items = [item({ id: 'A', brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black', price: 200000 })];
  const competitors = [comp({ id: 'X', brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black Phone', price: 195000 })];

  const batch = matchCatalogue(items, competitors);

  assert.equal(batch.counts.auto, 0);
  assert.equal(batch.counts.ambiguous, 1);
  assert.equal(batch.ambiguous[0]!.tier, 3);
});

test('an empty catalogue produces empty buckets', () => {
  const batch = matchCatalogue([], [comp({})]);
  assert.deepEqual(batch.counts, { auto: 0, ambiguous: 0, unmatched: 0 });
});
