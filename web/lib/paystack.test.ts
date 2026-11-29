import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

import { fromMinorUnits, verifyPaystackSignature } from './paystack.ts';

const SECRET = 'sk_test_paystack_secret';
const PAYLOAD = '{"event":"charge.success","data":{"reference":"ref_1"}}';

const sign = (payload: string, secret = SECRET): string =>
  createHmac('sha512', secret).update(payload).digest('hex');

test('a correct signature is accepted', () => {
  assert.equal(verifyPaystackSignature(PAYLOAD, sign(PAYLOAD), SECRET), true);
});

test('a tampered body is rejected', () => {
  assert.equal(verifyPaystackSignature(`${PAYLOAD} `, sign(PAYLOAD), SECRET), false);
});

test('the wrong secret is rejected', () => {
  assert.equal(verifyPaystackSignature(PAYLOAD, sign(PAYLOAD, 'sk_other'), SECRET), false);
});

test('missing header or secret is rejected without throwing', () => {
  assert.equal(verifyPaystackSignature(PAYLOAD, null, SECRET), false);
  assert.equal(verifyPaystackSignature(PAYLOAD, '', SECRET), false);
  assert.equal(verifyPaystackSignature(PAYLOAD, sign(PAYLOAD), ''), false);
});

test('a signature of the wrong length is rejected', () => {
  assert.equal(verifyPaystackSignature(PAYLOAD, sign(PAYLOAD).slice(0, 20), SECRET), false);
});

test('amounts are converted from minor units', () => {
  assert.equal(fromMinorUnits(190000), 1900);
  assert.equal(fromMinorUnits(0), 0);
  assert.equal(fromMinorUnits(null), null);
  assert.equal(fromMinorUnits(undefined), null);
});
