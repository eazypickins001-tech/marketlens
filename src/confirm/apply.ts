/**
 * Apply human decisions to a match batch.
 *
 * confirmed -> alertable, confidence 1, method "human"
 * rejected  -> dropped, and never surfaced again
 * undecided -> unchanged bucket
 */

import { findDecision, type DecisionStore } from './decisions.js';
import type { MatchBatch } from '../core/match-all.js';
import type { MatchResult } from '../types.js';

export interface ApplyOutcome extends MatchBatch {
  confirmed: number;
  rejected: number;
}

export function applyDecisions(batch: MatchBatch, decisions: DecisionStore): ApplyOutcome {
  const matches: MatchResult[] = [];
  const ambiguous: MatchResult[] = [];
  let confirmed = 0;
  let rejected = 0;

  const handle = (match: MatchResult): void => {
    const decision = findDecision(decisions, match.catalogueItemId, match.competitorItemId);

    if (decision?.status === 'rejected') {
      rejected += 1;
      return;
    }

    if (decision?.status === 'confirmed') {
      confirmed += 1;
      // A manual link keeps its provenance; an approval becomes "human".
      const method = match.method === 'linked' ? 'linked' : 'human';
      matches.push({ ...match, status: 'confirmed', confidence: 1, method });
      return;
    }

    if (match.status === 'auto') matches.push(match);
    else ambiguous.push(match);
  };

  for (const match of batch.matches) handle(match);
  for (const match of batch.ambiguous) handle(match);

  return {
    matches,
    ambiguous,
    unmatched: batch.unmatched,
    counts: {
      auto: matches.length,
      ambiguous: ambiguous.length,
      unmatched: batch.unmatched.length,
    },
    confirmed,
    rejected,
  };
}
