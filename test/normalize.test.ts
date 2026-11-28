import test from 'node:test';
import assert from 'node:assert/strict';
import {
  baseAmount,
  baseUnit,
  extractPackSize,
  keyOf,
  normalizeText,
  normalizeTitle,
  tokenOverlap,
  unitPrice,
} from '../src/core/normalize.js';

test('normalizeText strips accents, hyphens and punctuation', () => {
  assert.equal(normalizeText('  Café  Crème!! '), 'cafe creme');
  assert.equal(normalizeText('Coca-Cola'), 'coca cola');
});

test('normalizeText keeps decimal points', () => {
  assert.equal(normalizeText('Oil 1.5 L'), 'oil 1.5 l');
});

test('normalizeTitle removes promo noise and percentages', () => {
  assert.equal(normalizeTitle('Coca-Cola 500 ML -20% SALE'), 'coca cola 500ml');
});

test('extractPackSize handles multi-packs', () => {
  assert.deepEqual(extractPackSize('Water 2 x 500ml'), { count: 2, amount: 500, unit: 'ml' });
});

test('extractPackSize returns null when there is no unit', () => {
  assert.equal(extractPackSize('Blue T-Shirt Large'), null);
});

test('1kg and 1000g share a base unit and amount', () => {
  const kg = extractPackSize('Rice 1kg');
  const g = extractPackSize('Rice 1000 g');
  assert.ok(kg);
  assert.ok(g);
  assert.equal(baseAmount(kg), baseAmount(g));
  assert.equal(baseUnit(kg), baseUnit(g));
});

test('unitPrice is per base unit', () => {
  assert.equal(unitPrice(24000, { count: 1, amount: 1000, unit: 'g' }), 24);
  assert.equal(unitPrice(24000, null), null);
});

test('tokenOverlap is a dice coefficient', () => {
  const score = tokenOverlap('Coca Cola 500ml bottle', 'Coca Cola 500 ml bottle plastic');
  assert.equal(score, 8 / 9);
});

test('tokenOverlap is zero for empty input', () => {
  assert.equal(tokenOverlap('', 'anything'), 0);
});

test('keyOf normalises identifiers', () => {
  assert.equal(keyOf(' ABC-123 '), 'abc123');
  assert.equal(keyOf(null), '');
  assert.equal(keyOf(undefined), '');
});
