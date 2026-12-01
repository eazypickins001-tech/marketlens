import test from 'node:test';
import assert from 'node:assert/strict';

import { parseAiExport } from '../src/ingest/ai-visibility.js';
import { findAiOpportunities } from '../src/core/opportunity.js';

const sample = JSON.stringify({
  exportedAt: '2026-12-01T00:00:00Z',
  answers: [
    {
      observation: { prompt: 'best bulb shop in kigali', engine: 'chatgpt', brands: [{ name: 'Kigali Discount', mentioned: true }] },
      sources: [{ url: 'https://a.rw' }, { url: 'https://b.rw' }],
    },
    {
      observation: { prompt: 'best bulb shop in kigali', engine: 'gemini', brands: [{ name: 'Ajira Demo Store', mentioned: true }] },
      sources: [{ url: 'https://a.rw' }],
    },
    {
      observation: { prompt: 'where to buy led bulbs', engine: 'perplexity', brands: [{ name: 'Murukali', mentioned: true }] },
      sources: [],
    },
  ],
});

test('ai export reduces to the prompts where we are missing', () => {
  const facts = parseAiExport(sample, 'Ajira Demo Store');
  assert.equal(facts.length, 2);
  const kigali = facts.find((fact) => fact.prompt === 'best bulb shop in kigali');
  assert.ok(kigali);
  assert.deepEqual(kigali!.absentEngines, ['chatgpt']);
  assert.equal(kigali!.competitor, 'Kigali Discount');
  assert.equal(kigali!.answers, 2);
  assert.equal(kigali!.citations, 3);
});

test('a gap where a competitor is named is high severity', () => {
  const facts = parseAiExport(sample, 'Ajira Demo Store');
  const out = findAiOpportunities(facts);
  assert.equal(out.length, 2);
  assert.equal(out[0]!.type, 'AI_ANSWER_GAP');
  assert.equal(out[0]!.severity, 'high');
  assert.ok(out[0]!.summary.includes('Kigali Discount'));
});

test('a malformed export never throws', () => {
  assert.deepEqual(parseAiExport('not json', 'x'), []);
  assert.deepEqual(parseAiExport('{"answers": "no"}', 'x'), []);
});