import test from 'node:test';
import assert from 'node:assert/strict';

import {
  allowedNumbers,
  templateStrategy,
  validateStrategy,
  writeStrategy,
} from '../src/core/strategy.js';
import { standaloneNumbers } from '../src/core/numbers.js';
import type { Opportunity } from '../src/core/opportunity.js';

const opportunity = (over: Partial<Opportunity> = {}): Opportunity => ({
  id: 'RANK_GAP:led bulb',
  type: 'RANK_GAP',
  subject: 'led bulb',
  severity: 'medium',
  evidence: { keyword: 'led bulb', volume: 1000, position: 7, url: 'https://shop.rw/led', capturedAt: 'x' },
  summary: 'You rank 7 for "led bulb". The first three places take most of the clicks.',
  ...over,
});

test('no opportunities means no model call', async () => {
  let calls = 0;
  const result = await writeStrategy([], async () => {
    calls += 1;
    return 'should not run';
  });
  assert.equal(calls, 0);
  assert.equal(result.source, 'none');
});

test('prose that cites evidence numbers is accepted', async () => {
  const result = await writeStrategy([opportunity()], async () =>
    'You rank 7 for "led bulb" out of 1000 searches. [RANK_GAP:led bulb]',
  );
  assert.equal(result.source, 'llm');
  assert.equal(result.rejected, false);
});

test('rule constants 3 and 20 are allowed', () => {
  assert.deepEqual(validateStrategy('Only the top 3 matter, out of the top 20.', [opportunity()]), []);
});

test('an invented number is rejected and the template used', async () => {
  let calls = 0;
  const result = await writeStrategy([opportunity()], async () => {
    calls += 1;
    return 'Fixing this could lift revenue by 42 percent.';
  });
  assert.equal(calls, 2);
  assert.equal(result.source, 'template');
  assert.equal(result.rejected, true);
  assert.match(result.reason ?? '', /42/);
});

test('a first bad attempt can still succeed on retry', async () => {
  let calls = 0;
  const result = await writeStrategy([opportunity()], async () => {
    calls += 1;
    return calls === 1 ? 'Revenue up 42 percent.' : 'You rank 7 for "led bulb". [RANK_GAP:led bulb]';
  });
  assert.equal(calls, 2);
  assert.equal(result.source, 'llm');
  assert.equal(result.attempts, 2);
});

test('the template only uses numbers present in the evidence', () => {
  const opportunities = [
    opportunity(),
    opportunity({
      id: 'CONTENT_GAP:naira4coin',
      type: 'CONTENT_GAP',
      subject: 'naira4coin',
      evidence: { keyword: 'naira4coin', volume: 1300, position: null, url: null, capturedAt: 'x' },
      summary: 'You do not rank in the top 20 for "naira4coin", which gets 1300 searches.',
    }),
  ];

  const text = templateStrategy(opportunities);
  const allowed = allowedNumbers(opportunities);
  const tokens = standaloneNumbers(text);
  for (const token of tokens) {
    assert.ok(allowed.has(String(Number(token))), `template used ${token}, not in evidence`);
  }
});

test('the template never prints internal ids or codes', () => {
  const opportunities = [
    opportunity(),
    opportunity({ id: 'UTILITY_PAGE_RANKS:naira4dollar', type: 'UTILITY_PAGE_RANKS', subject: 'naira4dollar' }),
  ];
  const text = templateStrategy(opportunities);
  assert.ok(!text.includes('RANK_GAP'));
  assert.ok(!text.includes('UTILITY_PAGE_RANKS'));
  assert.ok(!text.includes('['));
});

test('digits inside a keyword are not treated as claims', () => {
  const coin = opportunity({
    id: 'CONTENT_GAP:naira4coin',
    type: 'CONTENT_GAP',
    subject: 'naira4coin',
    evidence: { keyword: 'naira4coin', volume: 1300, position: null, url: null, capturedAt: 'x' },
  });
  assert.deepEqual(
    validateStrategy('You do not rank for naira4coin, which gets 1300 searches.', [coin]),
    [],
  );
  // but a fabricated figure still fails
  assert.deepEqual(validateStrategy('You do not rank for naira4coin, which gets 1300 searches; expect 45% more.', [coin]), ['45']);
});
