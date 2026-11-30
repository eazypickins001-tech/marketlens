import test from 'node:test';
import assert from 'node:assert/strict';

import { isAdminEmail, parseAdminEmails } from './admin-allowlist.ts';

test('the allowlist is parsed, trimmed and lowercased', () => {
  assert.deepEqual(parseAdminEmails(' Denor@Example.com , ops@shop.rw '), [
    'denor@example.com',
    'ops@shop.rw',
  ]);
});

test('an empty allowlist makes nobody an admin', () => {
  assert.equal(isAdminEmail('denor@example.com', ''), false);
  assert.equal(isAdminEmail('denor@example.com', undefined), false);
});

test('membership is case and whitespace insensitive', () => {
  assert.equal(isAdminEmail(' DENOR@example.com ', 'denor@example.com'), true);
  assert.equal(isAdminEmail('other@example.com', 'denor@example.com'), false);
});

test('a partial match does not pass', () => {
  assert.equal(isAdminEmail('denor@example.com.evil', 'denor@example.com'), false);
});
