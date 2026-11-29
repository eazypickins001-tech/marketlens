import test from 'node:test';
import assert from 'node:assert/strict';

import { AUTO_PRECISION_GATE, evaluate, passesGate, type LabelledCase } from '../src/precision.js';
import type { CatalogueItem, CompetitorItem } from '../src/types.js';

const cat = (over: Partial<CatalogueItem> = {}): CatalogueItem => ({
  id: 'c',
  brand: null,
  title: '',
  price: 1000,
  currency: 'RWF',
  ...over,
});

const comp = (over: Partial<CompetitorItem> = {}): CompetitorItem => ({
  id: 'k',
  competitorId: 'shop',
  url: 'https://a.rw/1',
  brand: null,
  title: '',
  price: 1000,
  currency: 'RWF',
  inStock: true,
  capturedAt: '2026-11-29T00:00:00Z',
  ...over,
});

const testCase = (over: Partial<LabelledCase>): LabelledCase => ({
  name: 'case',
  catalogue: cat(),
  competitor: comp(),
  expected: false,
  ...over,
});

test('a perfect corpus scores 1.0 on precision and recall', () => {
  const report = evaluate([
    testCase({ name: 'gtin', catalogue: cat({ gtin: '1' }), competitor: comp({ gtin: '1' }), expected: true }),
    testCase({ name: 'different brand', catalogue: cat({ brand: 'A', title: 'X' }), competitor: comp({ brand: 'B', title: 'X' }) }),
  ]);

  assert.equal(report.precision, 1);
  assert.equal(report.recall, 1);
  assert.equal(report.truePositives, 1);
  assert.equal(report.falsePositives, 0);
  assert.equal(passesGate(report), true);
});

test('a false positive lowers precision and fails the gate', () => {
  const report = evaluate([
    testCase({
      name: 'labelled as different but auto-matched',
      catalogue: cat({ brand: 'A', title: 'Same product' }),
      competitor: comp({ brand: 'A', title: 'Same product' }),
      expected: false,
    }),
  ]);

  assert.equal(report.falsePositives, 1);
  assert.equal(report.precision, 0);
  assert.equal(report.autoPredicted, 1);
  assert.equal(passesGate(report), false);
  assert.match(report.failures[0]!.got, /tier 2/);
});

test('a missed pair lowers recall without failing the gate', () => {
  const report = evaluate([
    testCase({ name: 'no brand', catalogue: cat({ brand: 'A', title: 'Only here' }), competitor: comp({ title: 'Only here' }), expected: true }),
  ]);

  assert.equal(report.falseNegatives, 1);
  assert.equal(report.recall, 0);
  assert.equal(report.autoPrecision, 1, 'nothing was auto-accepted, so precision is not penalised');
  assert.equal(passesGate(report), true);
  assert.match(report.failures[0]!.got, /unmatched/);
});

test('an empty corpus passes rather than dividing by zero', () => {
  const report = evaluate([]);
  assert.equal(report.precision, 1);
  assert.equal(report.recall, 1);
  assert.equal(report.autoPredicted, 0);
  assert.equal(passesGate(report), true);
});

test('tier 3 predictions are counted but kept out of the gate', () => {
  const report = evaluate([
    testCase({
      name: 'tier 3',
      catalogue: cat({ brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black' }),
      competitor: comp({ brand: 'Samsung', title: 'Samsung Galaxy A15 128GB Black Smartphone' }),
      expected: true,
    }),
  ]);

  assert.equal(report.perTier.length, 1);
  assert.equal(report.perTier[0]!.tier, 3);
  assert.equal(report.autoPredicted, 0);
  assert.equal(passesGate(report), true);
});

test('per-tier statistics count predictions and correctness', () => {
  const report = evaluate([
    testCase({ name: 'a', catalogue: cat({ gtin: '9' }), competitor: comp({ gtin: '9' }), expected: true }),
    testCase({ name: 'b', catalogue: cat({ gtin: '10' }), competitor: comp({ gtin: '10' }), expected: false }),
  ]);

  const tier1 = report.perTier.find((stat) => stat.tier === 1);
  assert.ok(tier1);
  assert.equal(tier1!.predicted, 2);
  assert.equal(tier1!.correct, 1);
});

test('the gate threshold is the documented 95 percent', () => {
  assert.equal(AUTO_PRECISION_GATE, 0.95);
});
