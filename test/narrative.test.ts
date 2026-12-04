import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedNumbers, narrate, template, validate } from '../src/core/narrative.js';
import type { Finding } from '../src/types.js';

const drop: Finding = {
  id: 'PRICE_DROP:comp-1:2026-11-27T06:00:00Z',
  type: 'PRICE_DROP',
  subjectId: 'comp-1',
  oldValue: 26000,
  newValue: 22000,
  delta: -4000,
  unit: 'price',
  sourceUrl: 'https://example.co.rw/p/1',
  confidence: 1,
  ruleVersion: '1.0.0',
  capturedAt: '2026-11-27T06:00:00Z',
};

test('no findings means no llm call at all', async () => {
  let calls = 0;
  const result = await narrate([], async () => {
    calls += 1;
    return 'should never be called';
  });
  assert.equal(calls, 0);
  assert.equal(result.source, 'none');
  assert.equal(result.text, '');
});

test('truthful prose that cites finding ids is accepted', async () => {
  const result = await narrate([drop], async () =>
    'A competitor now charges 22000, down from 26000. [PRICE_DROP:comp-1:2026-11-27T06:00:00Z]',
  );
  assert.equal(result.source, 'llm');
  assert.equal(result.rejected, false);
  assert.equal(result.attempts, 1);
  assert.equal(result.text, 'A competitor now charges 22000, down from 26000.');
});

test('an invented number is rejected and falls back to the template', async () => {
  let calls = 0;
  const result = await narrate([drop], async () => {
    calls += 1;
    return 'A competitor cut prices by 41%, costing you about 30000 a month.';
  });
  assert.equal(calls, 2);
  assert.equal(result.source, 'template');
  assert.equal(result.rejected, true);
  assert.match(result.reason ?? '', /41/);
  assert.equal(result.text, template([drop]));
});

test('a first bad attempt is retried and can still succeed', async () => {
  let calls = 0;
  const result = await narrate([drop], async () => {
    calls += 1;
    return calls === 1 ? 'They cut prices by 41%.' : 'A competitor now charges 22000, down from 26000.';
  });
  assert.equal(calls, 2);
  assert.equal(result.source, 'llm');
  assert.equal(result.attempts, 2);
});

test('citations are not treated as claims', async () => {
  const text = 'Prices moved. [PRICE_DROP:comp-1:2026-11-27T06:00:00Z]';
  assert.deepEqual(validate(text, [drop]), []);
});

test('validate lists the numbers that were not in the facts', () => {
  assert.deepEqual(validate('It fell by 37% to 999.', [drop]), ['37', '999']);
});

test('allowed numbers include derived percentage and absolute delta', () => {
  const allowed = allowedNumbers([drop]);
  assert.ok(allowed.has('26000'));
  assert.ok(allowed.has('22000'));
  assert.ok(allowed.has('4000'));
  assert.ok(allowed.has('15') || allowed.has('15.4'));
});

test('template never introduces a number absent from the findings', () => {
  const allowed = allowedNumbers([drop]);
  const text = template([drop]);
  const numbers = (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, ''));
  for (const n of numbers) {
    assert.ok(allowed.has(n), `template used a number not in findings: ${n}`);
  }
});

test('template names the competitor and location when known', () => {
  const text = template([
    {
      ...drop,
      type: 'PRICE_ADVANTAGE',
      productLabel: 'Infinix Hot 70',
      competitor: 'Pointek',
      competitorLocation: 'Ikeja, Lagos, Nigeria',
      oldValue: 224900,
      newValue: 257500,
      delta: 32600,
    },
  ]);
  assert.match(text, /Pointek in Ikeja, Lagos, Nigeria/);
  assert.match(text, /224900/);
  assert.match(text, /257500/);
});
