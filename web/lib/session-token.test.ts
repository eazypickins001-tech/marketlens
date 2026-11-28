import test from 'node:test';
import assert from 'node:assert/strict';

import { createSessionValue, parseSessionValue, SESSION_MAX_AGE } from './session-token.ts';

process.env.AUTH_SECRET = 'a'.repeat(48);

test('a freshly signed session round-trips', () => {
  const value = createSessionValue('owner@shop.rw');
  assert.deepEqual(parseSessionValue(value), { email: 'owner@shop.rw' });
});

test('an expired session is rejected', () => {
  const issued = Date.now();
  const value = createSessionValue('owner@shop.rw', issued);
  const after = issued + SESSION_MAX_AGE * 1000 + 1000;
  assert.equal(parseSessionValue(value, after), null);
});

test('a tampered payload is rejected', () => {
  const value = createSessionValue('owner@shop.rw');
  const [body, signature] = value.split('.');
  const forged = Buffer.from('attacker@evil.rw|9999999999999').toString('base64url');
  assert.equal(parseSessionValue(`${forged}.${signature}`), null);
  // and the original body still fails with the wrong signature
  assert.equal(parseSessionValue(`${body}.${'x'.repeat((signature ?? '').length)}`), null);
});

test('garbage is rejected without throwing', () => {
  assert.equal(parseSessionValue(undefined), null);
  assert.equal(parseSessionValue(''), null);
  assert.equal(parseSessionValue('nodot'), null);
  assert.equal(parseSessionValue('.onlysig'), null);
  assert.equal(parseSessionValue('onlybody.'), null);
});

test('a short AUTH_SECRET is refused', () => {
  const previous = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = 'too-short';
  try {
    assert.throws(() => createSessionValue('a@b.c'), /AUTH_SECRET/);
  } finally {
    process.env.AUTH_SECRET = previous;
  }
});
