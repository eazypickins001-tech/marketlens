import test from 'node:test';
import assert from 'node:assert/strict';

import {
  findDecision,
  loadDecisions,
  loadPending,
  pairKey,
  saveDecisions,
  upsertDecision,
  type Decision,
} from '../src/confirm/decisions.js';
import { applyDecisions } from '../src/confirm/apply.js';
import type { MatchBatch } from '../src/core/match-all.js';
import type { CatalogueItem, MatchResult } from '../src/types.js';

const match = (over: Partial<MatchResult>): MatchResult => ({
  catalogueItemId: 'cat',
  competitorItemId: 'comp',
  tier: 2,
  method: 'brand+title',
  confidence: 0.95,
  status: 'auto',
  ...over,
});

const catalogueItem = (id: string): CatalogueItem => ({
  id,
  brand: null,
  title: id,
  price: 1000,
  currency: 'RWF',
});

const decision = (over: Partial<Decision>): Decision => ({
  catalogueItemId: 'cat',
  competitorItemId: 'comp',
  status: 'confirmed',
  decidedAt: '2026-11-28T00:00:00Z',
  ...over,
});

test('pairKey is stable and cannot collide', () => {
  assert.equal(pairKey('a', 'b'), pairKey('a', 'b'));
  assert.notEqual(pairKey('a|b', 'c'), pairKey('a', 'b|c'));
  assert.notEqual(pairKey('a', 'b'), pairKey('b', 'a'));
});

test('loadDecisions ignores malformed input', () => {
  assert.deepEqual(loadDecisions(null), []);
  assert.deepEqual(loadDecisions('nope'), []);
  assert.deepEqual(loadDecisions('{"a":1}'), []);
  assert.deepEqual(loadDecisions('[{"catalogueItemId":"x"}]'), []);
});

test('upsertDecision replaces the same pair and keeps others', () => {
  let store = upsertDecision([], decision({ status: 'rejected' }));
  assert.equal(store.length, 1);

  store = upsertDecision(store, decision({ status: 'confirmed' }));
  assert.equal(store.length, 1);
  assert.equal(store[0]!.status, 'confirmed');

  store = upsertDecision(store, decision({ catalogueItemId: 'other', status: 'confirmed' }));
  assert.equal(store.length, 2);
});

test('saveDecisions round-trips', () => {
  const store = [decision({})];
  assert.deepEqual(loadDecisions(saveDecisions(store)), store);
});

test('findDecision matches on the pair only', () => {
  const store = [decision({ catalogueItemId: 'a', competitorItemId: 'b' })];
  assert.ok(findDecision(store, 'a', 'b'));
  assert.equal(findDecision(store, 'a', 'c'), undefined);
});

test('loadPending filters entries without ids', () => {
  const pending = loadPending('[{"catalogueItemId":"a","competitorItemId":"b"},{"label":"x"}]');
  assert.equal(pending.length, 1);
});

test('a confirmed pair becomes alertable even from the pending bucket', () => {
  const batch: MatchBatch = {
    matches: [match({ catalogueItemId: 'A', competitorItemId: 'X' })],
    ambiguous: [match({ catalogueItemId: 'B', competitorItemId: 'Y', status: 'pending', tier: 3, confidence: 0.8 })],
    unmatched: [catalogueItem('C')],
    counts: { auto: 1, ambiguous: 1, unmatched: 1 },
  };

  const outcome = applyDecisions(batch, [
    decision({ catalogueItemId: 'B', competitorItemId: 'Y', status: 'confirmed' }),
  ]);

  assert.equal(outcome.matches.length, 2);
  const promoted = outcome.matches.find((m) => m.catalogueItemId === 'B');
  assert.ok(promoted);
  assert.equal(promoted!.status, 'confirmed');
  assert.equal(promoted!.method, 'human');
  assert.equal(promoted!.confidence, 1);
  assert.equal(outcome.counts.ambiguous, 0);
  assert.equal(outcome.confirmed, 1);
});

test('a rejected pair disappears and is counted', () => {
  const batch: MatchBatch = {
    matches: [match({ catalogueItemId: 'A', competitorItemId: 'X' })],
    ambiguous: [
      match({ catalogueItemId: 'B', competitorItemId: 'Y', status: 'pending', tier: 3, confidence: 0.8 }),
      match({ catalogueItemId: 'C', competitorItemId: 'Z', status: 'pending', tier: 3, confidence: 0.8 }),
    ],
    unmatched: [],
    counts: { auto: 1, ambiguous: 2, unmatched: 0 },
  };

  const outcome = applyDecisions(batch, [
    decision({ catalogueItemId: 'B', competitorItemId: 'Y', status: 'rejected', reason: 'pack size differs' }),
  ]);

  assert.equal(outcome.ambiguous.length, 1);
  assert.equal(outcome.ambiguous[0]!.catalogueItemId, 'C');
  assert.equal(outcome.rejected, 1);
});

test('a rejected auto match is removed from the alertable list', () => {
  const batch: MatchBatch = {
    matches: [match({ catalogueItemId: 'A', competitorItemId: 'X' })],
    ambiguous: [],
    unmatched: [],
    counts: { auto: 1, ambiguous: 0, unmatched: 0 },
  };

  const outcome = applyDecisions(batch, [
    decision({ catalogueItemId: 'A', competitorItemId: 'X', status: 'rejected' }),
  ]);

  assert.equal(outcome.matches.length, 0);
  assert.equal(outcome.counts.auto, 0);
});

test('undecided pairs keep their original bucket', () => {
  const batch: MatchBatch = {
    matches: [match({ catalogueItemId: 'A', competitorItemId: 'X' })],
    ambiguous: [match({ catalogueItemId: 'B', competitorItemId: 'Y', status: 'pending', tier: 3 })],
    unmatched: [catalogueItem('C')],
    counts: { auto: 1, ambiguous: 1, unmatched: 1 },
  };

  const outcome = applyDecisions(batch, []);
  assert.deepEqual(outcome.counts, { auto: 1, ambiguous: 1, unmatched: 1 });
  assert.equal(outcome.confirmed, 0);
  assert.equal(outcome.rejected, 0);
});

test('loadDecisions tolerates a UTF-8 BOM (PowerShell / Notepad files)', () => {
  const text = '\uFEFF[{"catalogueItemId":"a","competitorItemId":"b","status":"confirmed","decidedAt":"2026-11-28T00:00:00Z"}]';
  assert.equal(loadDecisions(text).length, 1);
});

test('loadPending tolerates a UTF-8 BOM', () => {
  const text = '\uFEFF[{"catalogueItemId":"a","competitorItemId":"b","label":"x","competitor":"y","tier":3,"method":"m","confidence":0.8}]';
  assert.equal(loadPending(text).length, 1);
});
