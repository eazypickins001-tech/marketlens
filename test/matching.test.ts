import test from 'node:test';
import assert from 'node:assert/strict';
import { canAlert, matchBest, matchPair } from '../src/core/matching.js';
import type { CatalogueItem, CompetitorItem } from '../src/types.js';

const cat = (over: Partial<CatalogueItem> = {}): CatalogueItem => ({
  id: 'cat-1',
  sku: null,
  gtin: null,
  brand: 'Samsung',
  title: 'Samsung Galaxy A15 128GB Black',
  packSize: null,
  price: 200000,
  currency: 'RWF',
  ...over,
});

const comp = (over: Partial<CompetitorItem> = {}): CompetitorItem => ({
  id: 'comp-1',
  competitorId: 'c-1',
  url: 'https://example.co.rw/p/1',
  brand: 'Samsung',
  title: 'Samsung Galaxy A15 128gb black',
  sku: null,
  gtin: null,
  packSize: null,
  price: 195000,
  currency: 'RWF',
  inStock: true,
  capturedAt: '2026-11-27T06:00:00Z',
  ...over,
});

test('tier 1: exact GTIN auto-accepts', () => {
  const result = matchPair(cat({ gtin: '4006381333931' }), comp({ gtin: '4006381333931' }));
  assert.ok(result);
  assert.equal(result!.tier, 1);
  assert.equal(result!.status, 'auto');
  assert.equal(result!.confidence, 1);
});

test('tier 1: exact SKU auto-accepts', () => {
  const result = matchPair(cat({ sku: 'SM-A155-BLK' }), comp({ sku: 'sm a155 blk' }));
  assert.ok(result);
  assert.equal(result!.tier, 1);
  assert.equal(result!.method, 'sku');
});

test('tier 2: same brand and normalised title auto-accepts', () => {
  const result = matchPair(
    cat({ brand: 'Coca-Cola', title: 'Coca Cola 500ml' }),
    comp({ brand: 'Coca-Cola', title: 'Coca-Cola 500 ML' }),
  );
  assert.ok(result);
  assert.equal(result!.tier, 2);
  assert.equal(result!.status, 'auto');
});

test('tier 3: fuzzy title is pending, never auto', () => {
  const result = matchPair(
    cat({ brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black' }),
    comp({ brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black Smartphone' }),
  );
  assert.ok(result);
  assert.equal(result!.tier, 3);
  assert.equal(result!.status, 'pending');
  assert.equal(result!.confidence, 0.8);
});

test('tier 4: price more than 3x away stays unmatched', () => {
  const result = matchPair(
    cat({ price: 200000 }),
    comp({ title: 'Samsung Galaxy A15 128GB Black Smartphone', price: 900000 }),
  );
  assert.equal(result, null);
});

test('tier 4: incompatible pack sizes stay unmatched', () => {
  const result = matchPair(
    cat({ brand: 'Rice', title: 'Rice 1kg Premium', price: 1000 }),
    comp({ brand: 'Rice', title: 'Rice 5kg Premium', price: 1200 }),
  );
  assert.equal(result, null);
});

test('tier 4: different brand never matches', () => {
  const result = matchPair(cat({ brand: 'Samsung' }), comp({ brand: 'Tecno' }));
  assert.equal(result, null);
});

test('matchBest prefers the lowest tier deterministically', () => {
  const best = matchBest(cat({ gtin: '111' }), [
    comp({ id: 'comp-a', gtin: null, title: 'Samsung Galaxy A15 128GB Black Smartphone' }),
    comp({ id: 'comp-b', gtin: '111', title: 'Unrelated listing' }),
  ]);
  assert.ok(best);
  assert.equal(best!.competitorItemId, 'comp-b');
  assert.equal(best!.tier, 1);
});

test('canAlert only permits auto and confirmed', () => {
  assert.equal(canAlert('auto'), true);
  assert.equal(canAlert('confirmed'), true);
  assert.equal(canAlert('pending'), false);
  assert.equal(canAlert('rejected'), false);
});
