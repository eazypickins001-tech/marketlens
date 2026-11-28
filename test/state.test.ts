import test from 'node:test';
import assert from 'node:assert/strict';
import { appendPoint, getSeries, loadStore, saveStore } from '../src/state.js';

const point = (price: number, capturedAt: string) => ({ price, currency: 'RWF', inStock: true, capturedAt });

test('loadStore tolerates missing and invalid input', () => {
  assert.deepEqual(loadStore(null), {});
  assert.deepEqual(loadStore(''), {});
  assert.deepEqual(loadStore('{not json'), {});
  assert.deepEqual(loadStore('{"a": 1}'), {});
});

test('appendPoint adds to a series and keeps a bounded history', () => {
  let store = appendPoint({}, 'u1', point(1000, '2026-11-01'));
  store = appendPoint(store, 'u1', point(2000, '2026-11-02'));
  store = appendPoint(store, 'u1', point(3000, '2026-11-03'), 2);

  assert.equal(getSeries(store, 'u1').length, 2);
  assert.deepEqual(
    getSeries(store, 'u1').map((p) => p.price),
    [2000, 3000],
  );
});

test('appendPoint does not mutate the input store', () => {
  const before = {};
  const after = appendPoint(before, 'u1', point(1000, '2026-11-01'));
  assert.deepEqual(before, {});
  assert.equal(getSeries(after, 'u1').length, 1);
});

test('saveStore round-trips through loadStore', () => {
  const store = appendPoint({}, 'u1', point(1000, '2026-11-01'));
  assert.deepEqual(loadStore(saveStore(store)), store);
});

test('getSeries on an unknown key returns an empty array', () => {
  assert.deepEqual(getSeries({}, 'nope'), []);
});

test('loadStore tolerates a UTF-8 BOM', () => {
  assert.deepEqual(loadStore('\uFEFF{"u1": []}'), { u1: [] });
});
