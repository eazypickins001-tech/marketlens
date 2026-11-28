import test from 'node:test';
import assert from 'node:assert/strict';
import { RULE_VERSION, computeFindings } from '../src/core/rules.js';
import type { MatchedSeries, RulesInput } from '../src/types.js';

const series = (over: Partial<MatchedSeries> = {}): MatchedSeries => ({
  catalogueItemId: 'cat-1',
  competitorItemId: 'comp-1',
  status: 'confirmed',
  ourPrice: 24000,
  currency: 'RWF',
  sourceUrl: 'https://example.co.rw/p/1',
  history: [
    { price: 26000, currency: 'RWF', inStock: true, capturedAt: '2026-11-20T06:00:00Z' },
    { price: 22000, currency: 'RWF', inStock: true, capturedAt: '2026-11-27T06:00:00Z' },
  ],
  ...over,
});

const run = (input: Partial<RulesInput> = {}): ReturnType<typeof computeFindings> =>
  computeFindings({ now: '2026-11-28T00:00:00Z', matched: [series()], ...input });

const types = (findings: ReturnType<typeof computeFindings>): string[] => findings.map((f) => f.type);

test('emits PRICE_DROP with old, new and delta', () => {
  const findings = run();
  const drop = findings.find((f) => f.type === 'PRICE_DROP');
  assert.ok(drop);
  assert.equal(drop!.oldValue, 26000);
  assert.equal(drop!.newValue, 22000);
  assert.equal(drop!.delta, -4000);
  assert.equal(drop!.ruleVersion, RULE_VERSION);
});

test('emits COMPETITOR_UNDERCUTS against our price', () => {
  assert.ok(types(run()).includes('COMPETITOR_UNDERCUTS'));
});

test('pending matches produce no findings at all', () => {
  assert.deepEqual(run({ matched: [series({ status: 'pending' })] }), []);
});

test('rejected matches produce no findings at all', () => {
  assert.deepEqual(run({ matched: [series({ status: 'rejected' })] }), []);
});

test('a change under the 5% threshold is not a finding', () => {
  const small = series({
    history: [
      { price: 22000, currency: 'RWF', inStock: true, capturedAt: '2026-11-20T06:00:00Z' },
      { price: 21500, currency: 'RWF', inStock: true, capturedAt: '2026-11-27T06:00:00Z' },
    ],
  });
  assert.equal(types(run({ matched: [small] })).includes('PRICE_DROP'), false);
});

test('stock-out is reported once and suppresses the price metrics', () => {
  const out = series({
    history: [
      { price: 22000, currency: 'RWF', inStock: true, capturedAt: '2026-11-20T06:00:00Z' },
      { price: 0, currency: 'RWF', inStock: false, capturedAt: '2026-11-27T06:00:00Z' },
    ],
  });
  const findings = run({ matched: [out] });
  assert.ok(types(findings).includes('STOCK_OUT'));
  assert.equal(types(findings).includes('PRICE_DROP'), false);
});

test('rank drop and top-10 exit are both reported', () => {
  const findings = run({
    matched: [],
    ranks: [
      {
        keyword: 'led bulb kigali',
        ourUrl: 'https://shop.rw/led',
        history: [
          { position: 8, capturedAt: '2026-11-20T06:00:00Z' },
          { position: 12, capturedAt: '2026-11-27T06:00:00Z' },
        ],
      },
    ],
  });
  const found = types(findings);
  assert.ok(found.includes('RANK_DROP'));
  assert.ok(found.includes('DROPPED_OUT_OF_TOP_10'));
});

test('competitor overtaking us is detected', () => {
  const findings = run({
    matched: [],
    ranks: [
      {
        keyword: 'led bulb kigali',
        ourUrl: 'https://shop.rw/led',
        history: [
          { position: 3, capturedAt: '2026-11-20T06:00:00Z' },
          { position: 6, capturedAt: '2026-11-27T06:00:00Z' },
        ],
        competitors: [
          {
            url: 'https://rival.rw/led',
            history: [
              { position: 5, capturedAt: '2026-11-20T06:00:00Z' },
              { position: 2, capturedAt: '2026-11-27T06:00:00Z' },
            ],
          },
        ],
      },
    ],
  });
  assert.ok(types(findings).includes('COMPETITOR_OVERTAKES_US'));
});

test('output is deterministic for the same input', () => {
  const first = run();
  const second = run();
  assert.deepEqual(
    first.map((f) => f.id),
    second.map((f) => f.id),
  );
});

test('a single data point produces nothing', () => {
  const one = series({
    history: [{ price: 22000, currency: 'RWF', inStock: true, capturedAt: '2026-11-27T06:00:00Z' }],
  });
  assert.deepEqual(run({ matched: [one] }), []);
});
