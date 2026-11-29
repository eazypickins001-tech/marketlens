import test from 'node:test';
import assert from 'node:assert/strict';

import { countCatalogueRows, parseCompetitors } from './pipeline.ts';

test('countCatalogueRows ignores the header and blank lines', () => {
  assert.equal(countCatalogueRows('title,price\nA,1\nB,2'), 2);
  assert.equal(countCatalogueRows('title,price\n\nA,1\n\n'), 1);
  assert.equal(countCatalogueRows('title,price'), 0);
  assert.equal(countCatalogueRows(''), 0);
});

test('parseCompetitors accepts Name|url and bare urls', () => {
  const rows = parseCompetitors('Kigali Discount|https://a.rw/x\nhttps://b.rw/y\n');
  assert.equal(rows.length, 2);
  assert.equal(rows[0]!.name, 'Kigali Discount');
  assert.equal(rows[0]!.url, 'https://a.rw/x');
  assert.equal(rows[1]!.name, 'b.rw');
});

test('parseCompetitors de-duplicates by url', () => {
  const rows = parseCompetitors('https://a.rw/x\nOther|https://a.rw/x');
  assert.equal(rows.length, 1);
});

test('parseCompetitors rejects a line that is not a url', () => {
  assert.throws(() => parseCompetitors('Kigali Discount|kigali.rw/x'), /Not a URL/);
});

test('parseCompetitors rejects an empty list', () => {
  assert.throws(() => parseCompetitors('   \n\n'), /at least one competitor/);
});
