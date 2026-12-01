import test from 'node:test';
import assert from 'node:assert/strict';

import { findPriceOpportunities } from '../src/core/opportunity.js';
import type { PriceFact } from '../src/core/opportunity.js';

const price = (over: Partial<PriceFact>): PriceFact => ({
  subject: 'sku:KDL-XM-BULB-1',
  ourPrice: 39000,
  theirPrice: 32000,
  currency: 'RWF',
  status: 'confirmed',
  capturedAt: '2026-11-30T00:00:00Z',
  ...over,
});

test('being materially above a competitor is an opportunity', () => {
  const out = findPriceOpportunities([price({})]);
  assert.equal(out.length, 1);
  assert.equal(out[0]!.type, 'PRICE_GAP_ABOVE');
  assert.equal(out[0]!.evidence.gapPct, 21.9);
  assert.match(out[0]!.summary, /RWF 39,000/);
});

test('being materially below a competitor is an opportunity too', () => {
  const out = findPriceOpportunities([price({ ourPrice: 30000, theirPrice: 40000 })]);
  assert.equal(out[0]!.type, 'PRICE_GAP_BELOW');
  assert.equal(out[0]!.evidence.gapPct, -25);
});

test('a gap under the threshold is noise', () => {
  assert.deepEqual(findPriceOpportunities([price({ ourPrice: 33000, theirPrice: 32000 })]), []);
});

test('pending and rejected matches never produce advice', () => {
  assert.deepEqual(findPriceOpportunities([price({ status: 'pending' })]), []);
  assert.deepEqual(findPriceOpportunities([price({ status: 'rejected' })]), []);
});

test('a large gap is high severity, a modest one is medium', () => {
  assert.equal(findPriceOpportunities([price({ ourPrice: 50000, theirPrice: 32000 })])[0]!.severity, 'high');
  assert.equal(findPriceOpportunities([price({ ourPrice: 39000, theirPrice: 32000 })])[0]!.severity, 'medium');
});

test('the summary names the subject and both prices', () => {
  const out = findPriceOpportunities([price({})]);
  assert.match(out[0]!.summary, /sku:KDL-XM-BULB-1/);
  assert.match(out[0]!.summary, /RWF 32,000/);
});

test('zero or negative prices are ignored', () => {
  assert.deepEqual(findPriceOpportunities([price({ theirPrice: 0 })]), []);
  assert.deepEqual(findPriceOpportunities([price({ ourPrice: 0 })]), []);
});
