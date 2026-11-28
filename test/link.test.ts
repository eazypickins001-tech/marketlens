import test from 'node:test';
import assert from 'node:assert/strict';

import { applyLinks, ignoredCatalogueIds, sourcesOf, IGNORE_COMPETITOR } from '../src/core/link.js';
import { applyDecisions } from '../src/confirm/apply.js';
import type { Decision } from '../src/confirm/decisions.js';
import type { CatalogueItem, CompetitorItem, MatchResult } from '../src/types.js';

const item = (id: string, title = id): CatalogueItem => ({
  id,
  brand: null,
  title,
  price: 1000,
  currency: 'RWF',
});

const comp = (url: string): CompetitorItem => ({
  id: url,
  competitorId: 'Shop',
  url,
  brand: null,
  title: 'Page title',
  price: 1000,
  currency: 'RWF',
  inStock: true,
  capturedAt: '2026-11-28T00:00:00Z',
});

const decision = (over: Partial<Decision>): Decision => ({
  catalogueItemId: 'sku:A',
  competitorItemId: 'https://rival.rw/a',
  status: 'confirmed',
  decidedAt: '2026-11-28T00:00:00Z',
  ...over,
});

const catalogue = [item('sku:A'), item('sku:B')];
const competitors = [comp('https://rival.rw/a'), comp('https://rival.rw/b')];

test('a confirmed link becomes a match even though the matcher never proposed it', () => {
  const linked = applyLinks([decision({})], catalogue, competitors, []);
  assert.equal(linked.length, 1);
  assert.equal(linked[0]!.method, 'linked');
  assert.equal(linked[0]!.catalogueItemId, 'sku:A');
  assert.equal(linked[0]!.competitorItemId, 'https://rival.rw/a');
});

test('rejected and ignored decisions never create a link', () => {
  assert.equal(applyLinks([decision({ status: 'rejected' })], catalogue, competitors, []).length, 0);
  assert.equal(
    applyLinks([decision({ competitorItemId: IGNORE_COMPETITOR })], catalogue, competitors, []).length,
    0,
  );
});

test('a link to an unknown catalogue row or unknown page is dropped', () => {
  assert.equal(
    applyLinks([decision({ catalogueItemId: 'sku:ZZZ' })], catalogue, competitors, []).length,
    0,
  );
  assert.equal(
    applyLinks([decision({ competitorItemId: 'https://not-fetched.rw/x' })], catalogue, competitors, []).length,
    0,
  );
});

test('a pair the matcher already proposed is not duplicated', () => {
  const existing: MatchResult[] = [
    {
      catalogueItemId: 'sku:A',
      competitorItemId: 'https://rival.rw/a',
      tier: 2,
      method: 'brand+title',
      confidence: 0.95,
      status: 'auto',
    },
  ];
  assert.equal(applyLinks([decision({})], catalogue, competitors, existing).length, 0);
});

test('linked matches keep their provenance through applyDecisions', () => {
  const linked = applyLinks([decision({})], catalogue, competitors, []);
  const outcome = applyDecisions(
    { matches: linked, ambiguous: [], unmatched: [], counts: { auto: 1, ambiguous: 0, unmatched: 0 } },
    [decision({})],
  );

  assert.equal(outcome.matches.length, 1);
  assert.equal(outcome.matches[0]!.status, 'confirmed');
  assert.equal(outcome.matches[0]!.method, 'linked', 'a link must not be relabelled as a plain approval');
  assert.equal(outcome.confirmed, 1);
});

test('ignoredCatalogueIds collects only empty-target rejections', () => {
  const ids = ignoredCatalogueIds([
    decision({ catalogueItemId: 'sku:A', competitorItemId: IGNORE_COMPETITOR, status: 'rejected' }),
    decision({ catalogueItemId: 'sku:B', status: 'rejected' }),
    decision({ catalogueItemId: 'sku:C', status: 'confirmed' }),
  ]);
  assert.deepEqual([...ids], ['sku:A']);
});

test('sourcesOf exposes name and url only', () => {
  assert.deepEqual(sourcesOf([comp('https://rival.rw/a')]), [
    { name: 'Shop', url: 'https://rival.rw/a' },
  ]);
});
