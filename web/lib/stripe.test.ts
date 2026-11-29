import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

import { verifyStripeSignature } from './stripe.ts';

const SECRET = 'whsec_test_secret';
const PAYLOAD = '{"id":"evt_1","type":"checkout.session.completed"}';

function header(timestamp: number, secret = SECRET): string {
  const signature = createHmac('sha256', secret).update(`${timestamp}.${PAYLOAD}`).digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

const now = 1_800_000_000;

test('a correct signature inside the tolerance window is accepted', () => {
  assert.equal(verifyStripeSignature(PAYLOAD, header(now), SECRET, now), true);
});

test('a tampered body is rejected', () => {
  assert.equal(verifyStripeSignature(`${PAYLOAD} `, header(now), SECRET, now), false);
});

test('the wrong secret is rejected', () => {
  assert.equal(verifyStripeSignature(PAYLOAD, header(now, 'whsec_other'), SECRET, now), false);
});

test('a stale timestamp is rejected, even with a valid signature', () => {
  assert.equal(verifyStripeSignature(PAYLOAD, header(now - 3600), SECRET, now), false);
});

test('a future timestamp beyond tolerance is rejected', () => {
  assert.equal(verifyStripeSignature(PAYLOAD, header(now + 3600), SECRET, now), false);
});

test('missing or malformed headers are rejected without throwing', () => {
  assert.equal(verifyStripeSignature(PAYLOAD, null, SECRET, now), false);
  assert.equal(verifyStripeSignature(PAYLOAD, '', SECRET, now), false);
  assert.equal(verifyStripeSignature(PAYLOAD, 'v1=abc', SECRET, now), false);
  assert.equal(verifyStripeSignature(PAYLOAD, 't=notanumber,v1=abc', SECRET, now), false);
  assert.equal(verifyStripeSignature(PAYLOAD, header(now), '', now), false);
});

test('any matching v1 signature wins during secret rotation', () => {
  const t = now;
  const good = createHmac('sha256', SECRET).update(`${t}.${PAYLOAD}`).digest('hex');
  assert.equal(verifyStripeSignature(PAYLOAD, `t=${t},v1=deadbeef,v1=${good}`, SECRET, now), true);
});
