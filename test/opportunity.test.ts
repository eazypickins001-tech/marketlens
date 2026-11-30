import test from 'node:test';
import assert from 'node:assert/strict';

import { MIN_VOLUME, findOpportunities, isUtilityPath } from '../src/core/opportunity.js';
import type { RankFact } from '../src/core/opportunity.js';

const fact = (over: Partial<RankFact>): RankFact => ({
  keyword: 'kw',
  volume: 1000,
  position: 2,
  url: 'https://shop.rw/product',
  capturedAt: '2026-11-30T00:00:00Z',
  ...over,
});

test('ranks 4 to 20 become RANK_GAP', () => {
  const out = findOpportunities([fact({ keyword: 'led bulb', position: 7 })]);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.type, 'RANK_GAP');
  assert.equal(out[0]!.evidence.position, 7);
});

test('absence from the top 20 becomes CONTENT_GAP', () => {
  const out = findOpportunities([fact({ keyword: 'naira4coin', position: null, volume: 1300 })]);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.type, 'CONTENT_GAP');
  assert.equal(out[0]!.severity, 'high');
});

test('a top-3 result on a login page is called out', () => {
  const out = findOpportunities([
    fact({ keyword: 'naira4dollar', position: 2, url: 'https://naira4dollar.com/login', volume: 1000 }),
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.type, 'UTILITY_PAGE_RANKS');
  assert.equal(out[0]!.severity, 'high');
});

test('a top-3 result on a real page produces nothing', () => {
  assert.deepEqual(findOpportunities([fact({ position: 1, url: 'https://shop.rw/led-bulb' })]), []);
});

test('keywords without demand are ignored', () => {
  assert.deepEqual(findOpportunities([fact({ volume: MIN_VOLUME - 1, position: 15 })]), []);
  assert.deepEqual(findOpportunities([fact({ volume: null, position: null })]), []);
});

test('a rank-20 keyword is a gap, rank 21 is a content gap', () => {
  assert.equal(findOpportunities([fact({ position: 20 })])[0]!.type, 'RANK_GAP');
  assert.equal(findOpportunities([fact({ position: 21 })])[0]!.type, 'CONTENT_GAP');
});

test('severity follows volume and position', () => {
  assert.equal(findOpportunities([fact({ position: 8, volume: 1000 })])[0]!.severity, 'high');
  assert.equal(findOpportunities([fact({ position: null, volume: 200 })])[0]!.severity, 'medium');
  assert.equal(findOpportunities([fact({ position: 8, volume: 200 })])[0]!.severity, 'low');
});

test('results are ordered by severity then volume, deterministically', () => {
  const out = findOpportunities([
    fact({ keyword: 'b', position: 8, volume: 200 }),
    fact({ keyword: 'a', position: null, volume: 1300 }),
    fact({ keyword: 'c', position: 8, volume: 1000 }),
  ]);
  assert.deepEqual(
    out.map((o) => o.keyword),
    ['a', 'c', 'b'],
  );

  const again = findOpportunities([
    fact({ keyword: 'b', position: 8, volume: 200 }),
    fact({ keyword: 'a', position: null, volume: 1300 }),
    fact({ keyword: 'c', position: 8, volume: 1000 }),
  ]);
  assert.deepEqual(
    out.map((o) => o.id),
    again.map((o) => o.id),
  );
});

test('utility paths are recognised with and without a host', () => {
  assert.equal(isUtilityPath('https://naira4dollar.com/login'), true);
  assert.equal(isUtilityPath('/login'), true);
  assert.equal(isUtilityPath('/login?next=/app'), true);
  assert.equal(isUtilityPath('/login-help'), false);
  assert.equal(isUtilityPath('https://naira4dollar.com/'), false);
  assert.equal(isUtilityPath(null), false);
});

test('every opportunity carries evidence and a deterministic summary', () => {
  const out = findOpportunities([fact({ keyword: 'led bulb', position: 9 })]);
  assert.match(out[0]!.summary, /You rank 9/);
  assert.equal(out[0]!.evidence.keyword, 'led bulb');
  assert.equal(out[0]!.evidence.volume, 1000);
});
