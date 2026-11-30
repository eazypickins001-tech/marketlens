import test from 'node:test';
import assert from 'node:assert/strict';

import { parseOverride, resolveLimits } from './limits.ts';

const starter = { competitors: 5, catalogueRows: 50 };
const growth = { competitors: 20, catalogueRows: 500 };

test('without an override the plan applies', () => {
  assert.deepEqual(resolveLimits(starter), starter);
  assert.deepEqual(resolveLimits(growth), growth);
});

test('an override replaces one number and leaves the other', () => {
  assert.deepEqual(resolveLimits(starter, { competitors: 40 }), {
    competitors: 40,
    catalogueRows: 50,
  });
});

test('null and negative overrides fall back to the plan', () => {
  assert.deepEqual(resolveLimits(starter, { competitors: null, catalogueRows: null }), starter);
  assert.deepEqual(resolveLimits(starter, { competitors: -5 }), starter);
});

test('fractional overrides are floored', () => {
  assert.equal(resolveLimits(starter, { catalogueRows: 99.9 }).catalogueRows, 99);
});

test('blank form fields clear the override', () => {
  assert.equal(parseOverride(''), null);
  assert.equal(parseOverride('  '), null);
  assert.equal(parseOverride(null), null);
});

test('numeric form fields parse and floor', () => {
  assert.equal(parseOverride('40'), 40);
  assert.equal(parseOverride('40.9'), 40);
  assert.equal(parseOverride('abc'), null);
  assert.equal(parseOverride('-1'), null);
});
