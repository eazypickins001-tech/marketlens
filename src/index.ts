/**
 * Smoke demo: facts -> rules -> narrative.
 *
 * Runs with a fake LLM so it needs no network and no keys:
 *   npm run demo
 *
 * The second call deliberately hallucinates a number to show the validator
 * rejecting it and falling back to the deterministic template.
 */

import { narrate } from './core/narrative.js';
import { computeFindings } from './core/rules.js';
import type { Finding, RulesInput } from './types.js';

const input: RulesInput = {
  now: '2026-11-28T09:00:00Z',
  matched: [
    {
      catalogueItemId: 'cat-1',
      competitorItemId: 'comp-1',
      status: 'confirmed',
      ourPrice: 24000,
      currency: 'RWF',
      sourceUrl: 'https://example-competitor.co.rw/product/led-bulb',
      history: [
        { price: 26000, currency: 'RWF', inStock: true, capturedAt: '2026-11-20T06:00:00Z' },
        { price: 22000, currency: 'RWF', inStock: true, capturedAt: '2026-11-27T06:00:00Z' },
      ],
    },
    {
      catalogueItemId: 'cat-2',
      competitorItemId: 'comp-2',
      status: 'pending',
      ourPrice: 8000,
      currency: 'RWF',
      sourceUrl: 'https://example-competitor.co.rw/product/cement',
      history: [
        { price: 9000, currency: 'RWF', inStock: true, capturedAt: '2026-11-20T06:00:00Z' },
        { price: 4000, currency: 'RWF', inStock: true, capturedAt: '2026-11-27T06:00:00Z' },
      ],
    },
  ],
  ranks: [
    {
      keyword: 'led bulb kigali',
      ourUrl: 'https://example-shop.rw/led-bulb',
      history: [
        { position: 4, capturedAt: '2026-11-20T06:00:00Z' },
        { position: 9, capturedAt: '2026-11-27T06:00:00Z' },
      ],
    },
  ],
};

const findings = computeFindings(input);

console.log(`findings: ${findings.length}`);
for (const f of findings) {
  console.log(`  ${f.id}  old=${f.oldValue} new=${f.newValue}`);
}

const honest = async (): Promise<string> =>
  'One competitor cut their price this week, and you slipped a few places on your main search term. ' +
  '[PRICE_DROP:comp-1:2026-11-27T06:00:00Z] [RANK_DROP:led bulb kigali:2026-11-27T06:00:00Z]';

const hallucinating = async (): Promise<string> =>
  'A competitor cut prices by 41% and you dropped 7 places, costing about 12000 RWF per week.';

report('honest LLM', await narrate(findings, honest));
report('hallucinating LLM', await narrate(findings, hallucinating));
report('no findings', await narrate([] as Finding[], honest));

function report(label: string, result: Awaited<ReturnType<typeof narrate>>): void {
  console.log(`\n--- ${label} ---`);
  console.log(`source=${result.source} attempts=${result.attempts} rejected=${result.rejected}`);
  if (result.reason) console.log(`reason: ${result.reason}`);
  console.log(result.text);
}
