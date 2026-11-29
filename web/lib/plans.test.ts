import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PLANS,
  TRIAL_DAYS,
  canUseProduct,
  daysLeft,
  effectiveStatus,
  planOf,
} from './plans.ts';

const DAY = 86_400_000;
const now = Date.parse('2026-11-29T00:00:00Z');

test('unknown plan ids fall back to starter, never to agency', () => {
  assert.equal(planOf('nonsense').id, 'starter');
  assert.equal(planOf(null).id, 'starter');
  assert.equal(planOf('agency').id, 'agency');
});

test('limits increase with price', () => {
  assert.ok(PLANS.starter.competitors < PLANS.growth.competitors);
  assert.ok(PLANS.growth.competitors < PLANS.agency.competitors);
  assert.ok(PLANS.starter.catalogueRows < PLANS.growth.catalogueRows);
});

test('an unexpired trial stays a trial', () => {
  const ends = new Date(now + 3 * DAY).toISOString();
  assert.equal(effectiveStatus('trialing', ends, now), 'trialing');
});

test('a lapsed trial becomes expired on read', () => {
  const ends = new Date(now - 1).toISOString();
  assert.equal(effectiveStatus('trialing', ends, now), 'expired');
});

test('a trial with no end date is treated as running', () => {
  assert.equal(effectiveStatus('trialing', null, now), 'trialing');
});

test('paid states pass through unchanged', () => {
  assert.equal(effectiveStatus('active', null, now), 'active');
  assert.equal(effectiveStatus('past_due', null, now), 'past_due');
  assert.equal(effectiveStatus('canceled', null, now), 'canceled');
  assert.equal(effectiveStatus('garbage', null, now), 'expired');
});

test('only trialing and active may create work', () => {
  assert.equal(canUseProduct('trialing'), true);
  assert.equal(canUseProduct('active'), true);
  assert.equal(canUseProduct('expired'), false);
  assert.equal(canUseProduct('past_due'), false);
  assert.equal(canUseProduct('canceled'), false);
});

test('daysLeft rounds up and never goes negative', () => {
  assert.equal(daysLeft(new Date(now + 2.5 * DAY).toISOString(), now), 3);
  assert.equal(daysLeft(new Date(now - DAY).toISOString(), now), 0);
  assert.equal(daysLeft(null, now), 0);
});

test('the trial is a positive number of days', () => {
  assert.ok(TRIAL_DAYS > 0);
});
