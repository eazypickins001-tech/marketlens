import test from 'node:test';
import assert from 'node:assert/strict';

import { parseRankJson } from '../src/ingest/ranks.js';

const sample = JSON.stringify([
  {
    keyword: 'naira4coin',
    volume: 1300,
    position: '',
    url: '',
    capturedAt: '2026-11-30T04:59:00Z',
  },
  {
    keyword: 'naira4dollar',
    volume: '1000',
    desktopPosition: '2',
    desktopUrl: 'https://naira4dollar.com/login',
    checkedAt: '2026-11-30T04:59:00Z',
  },
]);

test('parses the tracker export shape', () => {
  const rows = parseRankJson(sample);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    keyword: 'naira4coin',
    volume: 1300,
    position: null,
    url: null,
    capturedAt: '2026-11-30T04:59:00Z',
  });
  assert.equal(rows[1]!.position, 2);
  assert.equal(rows[1]!.url, 'https://naira4dollar.com/login');
});

test('empty strings and dashes mean not ranked, not zero', () => {
  const rows = parseRankJson(JSON.stringify([{ keyword: 'k', volume: 500, position: '-', url: '' }]));
  assert.equal(rows[0]!.position, null);
  assert.equal(rows[0]!.url, null);
});

test('rows without a keyword are dropped', () => {
  assert.deepEqual(parseRankJson(JSON.stringify([{ volume: 500 }, { keyword: 'k' }])).length, 1);
});

test('malformed input yields an empty list instead of throwing', () => {
  assert.deepEqual(parseRankJson('not json'), []);
  assert.deepEqual(parseRankJson('{"keyword":"k"}'), []);
  assert.deepEqual(parseRankJson('[]'), []);
});

test('a missing timestamp falls back to now', () => {
  const rows = parseRankJson(JSON.stringify([{ keyword: 'k' }]), new Date('2026-12-01T00:00:00Z'));
  assert.equal(rows[0]!.capturedAt, '2026-12-01T00:00:00.000Z');
});

test('keeps verification state and confidence when the export carries them', () => {
  const rows = parseRankJson(
    JSON.stringify([
      {
        keyword: 'led bulb',
        volume: 1000,
        position: 7,
        url: 'https://shop.rw/led',
        capturedAt: '2026-12-02T00:00:00Z',
        verificationState: 'pending',
        confidence: 'D',
        serpFeatures: ['organic', 'ai_overview'],
      },
    ]),
  );
  assert.equal(rows[0]!.verificationState, 'pending');
  assert.equal(rows[0]!.confidence, 'D');
  assert.deepEqual(rows[0]!.serpFeatures, ['organic', 'ai_overview']);
});
test('keeps the display range for an unconfirmed position', () => {
  const rows = parseRankJson(
    JSON.stringify([
      {
        keyword: 'led bulb',
        volume: 1000,
        position: 7,
        verificationState: 'pending',
        positionMin: 5,
        positionMax: 9,
      },
    ]),
  );
  assert.equal(rows[0]!.positionMin, 5);
  assert.equal(rows[0]!.positionMax, 9);
});