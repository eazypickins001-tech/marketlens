/**
 * Matcher precision harness.
 *
 * The product's only defensible asset is a match graph the customer trusts, so
 * "the matcher looks fine" is not an answer. This measures it against labelled
 * pairs and fails the run when auto-accepted precision drops below the gate in
 * docs/DEFINITION-OF-DONE.md.
 *
 * Pure evaluation logic, so the arithmetic is unit-tested separately from the
 * fixture data.
 */

import { matchPair } from './core/matching.js';
import type { CatalogueItem, CompetitorItem } from './types.js';

export interface LabelledCase {
  name: string;
  note?: string;
  catalogue: CatalogueItem;
  competitor: CompetitorItem;
  /** True when a human would say these are the same product. */
  expected: boolean;
}

export interface TierStat {
  tier: number;
  predicted: number;
  correct: number;
}

export interface Report {
  cases: number;
  expectedMatches: number;
  predictedMatches: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  /** Precision restricted to tiers that alert without human confirmation. */
  autoPrecision: number;
  autoPredicted: number;
  perTier: TierStat[];
  failures: Array<{ name: string; expected: boolean; got: string }>;
}

const ratio = (numerator: number, denominator: number): number =>
  denominator === 0 ? 1 : numerator / denominator;

export function evaluate(cases: LabelledCase[]): Report {
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  let predictedMatches = 0;
  let expectedMatches = 0;

  const perTier = new Map<number, TierStat>();
  const failures: Report['failures'] = [];

  for (const testCase of cases) {
    if (testCase.expected) expectedMatches += 1;

    const result = matchPair(testCase.catalogue, testCase.competitor);
    const predicted = result !== null;

    if (predicted) {
      predictedMatches += 1;
      const stat = perTier.get(result.tier) ?? { tier: result.tier, predicted: 0, correct: 0 };
      stat.predicted += 1;
      if (testCase.expected) stat.correct += 1;
      perTier.set(result.tier, stat);
    }

    if (predicted && testCase.expected) {
      truePositives += 1;
      continue;
    }

    if (predicted && !testCase.expected) {
      falsePositives += 1;
      failures.push({ name: testCase.name, expected: false, got: `matched at tier ${result.tier}` });
      continue;
    }

    if (!predicted && testCase.expected) {
      falseNegatives += 1;
      failures.push({ name: testCase.name, expected: true, got: 'unmatched' });
    }
  }

  const tiers = [...perTier.values()].sort((a, b) => a.tier - b.tier);
  const autoTiers = tiers.filter((stat) => stat.tier <= 2);
  const autoPredicted = autoTiers.reduce((sum, stat) => sum + stat.predicted, 0);
  const autoCorrect = autoTiers.reduce((sum, stat) => sum + stat.correct, 0);

  return {
    cases: cases.length,
    expectedMatches,
    predictedMatches,
    truePositives,
    falsePositives,
    falseNegatives,
    precision: ratio(truePositives, truePositives + falsePositives),
    recall: ratio(truePositives, truePositives + falseNegatives),
    autoPrecision: ratio(autoCorrect, autoPredicted),
    autoPredicted,
    perTier: tiers,
    failures,
  };
}

export const AUTO_PRECISION_GATE = 0.95;

/** The gate only applies when there is something to measure. */
export function passesGate(report: Report, gate = AUTO_PRECISION_GATE): boolean {
  if (report.autoPredicted === 0) return true;
  return report.autoPrecision >= gate;
}
