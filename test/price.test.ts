import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPrices, isPlausiblePrice, parseAmount, pickPrice } from '../src/core/price.js';

test('parseAmount handles thousands separators in both conventions', () => {
  assert.equal(parseAmount('5,000'), 5000);
  assert.equal(parseAmount('5.000'), 5000);
  assert.equal(parseAmount('1,234,567'), 1234567);
  assert.equal(parseAmount('1.234.567'), 1234567);
});

test('parseAmount handles decimal separators in both conventions', () => {
  assert.equal(parseAmount('50,000.00'), 50000);
  assert.equal(parseAmount('1.200,50'), 1200.5);
  assert.equal(parseAmount('12,50'), 12.5);
});

test('parseAmount rejects empty and non-positive input', () => {
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('abc'), null);
  assert.equal(parseAmount('0'), null);
});

test('extractPrices finds suffix-formatted prices', () => {
  const prices = extractPrices('Price: 5000 Rwf');
  assert.equal(prices.length, 1);
  assert.equal(prices[0]!.amount, 5000);
  assert.equal(prices[0]!.currency, 'RWF');
});

test('extractPrices finds prefix-formatted prices', () => {
  const prices = extractPrices('Only RWF 15,000 today');
  assert.equal(prices.length, 1);
  assert.equal(prices[0]!.amount, 15000);
  assert.equal(prices[0]!.currency, 'RWF');
});

test('extractPrices normalises FRW and Rwf to RWF', () => {
  assert.equal(extractPrices('FRW 1,200')[0]!.currency, 'RWF');
  assert.equal(extractPrices('1,200 Rwf')[0]!.currency, 'RWF');
  assert.equal(extractPrices('1,200 rwf')[0]!.currency, 'RWF');
});

test('extractPrices handles symbols and other African currencies', () => {
  assert.equal(extractPrices('₦45,000')[0]!.currency, 'NGN');
  assert.equal(extractPrices('KSh 2,500')[0]!.currency, 'KES');
  assert.equal(extractPrices('£19.99')[0]!.currency, 'GBP');
});

test('extractPrices ignores bare numbers with no currency', () => {
  assert.deepEqual(extractPrices('Model A15 128GB, shipped in 2024'), []);
});

test('extractPrices returns matches in document order', () => {
  const prices = extractPrices('Old 8,000 Rwf now 5,000 Rwf');
  assert.deepEqual(
    prices.map((p) => p.amount),
    [8000, 5000],
  );
});

test('pickPrice prefers the requested currency', () => {
  const prices = extractPrices('$20 or 25,000 Rwf');
  assert.equal(pickPrice(prices, 'RWF')!.amount, 25000);
  assert.equal(pickPrice(prices, 'USD')!.amount, 20);
  assert.equal(pickPrice([], 'RWF'), null);
});

test('isPlausiblePrice filters model numbers', () => {
  assert.equal(isPlausiblePrice(5000), true);
  assert.equal(isPlausiblePrice(15), false);
  assert.equal(isPlausiblePrice(999_999_999), false);
});
