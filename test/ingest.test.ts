import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCatalogue, parseCsv } from '../src/ingest/csv.js';

test('parseCsv handles quotes, embedded commas and CRLF', () => {
  const rows = parseCsv('a,b\r\n"Rice, 1kg","1,000"\r\n');
  assert.deepEqual(rows, [
    ['a', 'b'],
    ['Rice, 1kg', '1,000'],
  ]);
});

test('parseCsv handles escaped quotes and a BOM', () => {
  const rows = parseCsv('\uFEFFname,note\n"Say ""hi""",ok\n');
  assert.deepEqual(rows[1], ['Say "hi"', 'ok']);
});

test('parseCatalogue maps headers through aliases', () => {
  const csv = ['name,variant price,currency,vendor,barcode', 'LED Bulb,3500,RWF,Sahasra,111'].join('\n');
  const result = parseCatalogue(csv);

  assert.equal(result.errors.length, 0);
  assert.equal(result.items.length, 1);
  const item = result.items[0]!;
  assert.equal(item.title, 'LED Bulb');
  assert.equal(item.price, 3500);
  assert.equal(item.currency, 'RWF');
  assert.equal(item.brand, 'Sahasra');
  assert.equal(item.gtin, '111');
});

test('parseCatalogue reports bad rows with their line number', () => {
  const csv = ['title,price,sku', 'Rice 1kg,1000,R1', 'Bad Row,abc,B1', ',500,R2'].join('\n');
  const result = parseCatalogue(csv);

  assert.equal(result.items.length, 1);
  assert.equal(result.errors.length, 2);
  assert.equal(result.errors[0]!.row, 3);
  assert.match(result.errors[0]!.message, /unparseable price/);
  assert.equal(result.errors[1]!.row, 4);
  assert.match(result.errors[1]!.message, /missing title/);
});

test('parseCatalogue fails fast when a required column is absent', () => {
  const result = parseCatalogue('sku,currency\nA,RWF');
  assert.equal(result.items.length, 0);
  assert.match(result.errors[0]!.message, /missing required column/);
});

test('parseCatalogue applies a default currency and uses sku as the id', () => {
  const result = parseCatalogue('title,price,sku\nWidget,250,SKU-9', { defaultCurrency: 'kes' });
  const item = result.items[0]!;
  assert.equal(item.currency, 'KES');
  assert.equal(item.id, 'sku:SKU-9');
});

test('parseCatalogue falls back to a row id when there is no sku', () => {
  const result = parseCatalogue('title,price\nWidget,250');
  assert.match(result.items[0]!.id, /^row:2$/);
});
