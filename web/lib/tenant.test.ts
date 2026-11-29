import test from 'node:test';
import assert from 'node:assert/strict';

import { tenantSlugFor } from './tenant-slug.ts';

test('slug is readable and deterministic', () => {
  assert.equal(tenantSlugFor('denorgerald@gmail.com'), tenantSlugFor('denorgerald@gmail.com'));
  assert.match(tenantSlugFor('denorgerald@gmail.com'), /^denorgerald-[0-9a-f]{4}$/);
});

test('slug is case and whitespace insensitive', () => {
  assert.equal(tenantSlugFor('  Denor Gerald@Gmail.com '), tenantSlugFor('denor gerald@gmail.com'));
});

test('slug strips unsafe characters', () => {
  assert.match(tenantSlugFor('a+b/c@example.com'), /^a-b-c-[0-9a-f]{4}$/);
});

test('different addresses produce different slugs even with the same local part', () => {
  assert.notEqual(tenantSlugFor('shop@a.com'), tenantSlugFor('shop@b.com'));
});

test('a pathological local part still yields a usable key', () => {
  assert.match(tenantSlugFor('@example.com'), /^tenant-[0-9a-f]{4}$/);
});
