/**
 * Batch matching over a whole catalogue (ADR-011).
 *
 * Deterministic. Produces three visibly different buckets so the confirm UI can
 * show the customer exactly what needs their attention:
 *   matches   - tier 1-2, auto-accepted
 *   ambiguous - tier 3, or two catalogue items claiming the same competitor page
 *   unmatched - no acceptable candidate
 */

import { matchBest } from './matching.js';
import type { CatalogueItem, CompetitorItem, MatchResult } from '../types.js';

export interface MatchBatch {
  matches: MatchResult[];
  ambiguous: MatchResult[];
  unmatched: CatalogueItem[];
  counts: {
    auto: number;
    ambiguous: number;
    unmatched: number;
  };
}

export function matchCatalogue(items: CatalogueItem[], competitors: CompetitorItem[]): MatchBatch {
  const candidates: MatchResult[] = [];
  const unmatched: CatalogueItem[] = [];

  for (const item of items) {
    const best = matchBest(item, competitors);
    if (best) candidates.push(best);
    else unmatched.push(item);
  }

  // Collision: two products cannot legitimately share one competitor page.
  // Instead of silently picking one, both go to the confirm queue.
  const claims = new Map<string, MatchResult[]>();
  for (const match of candidates) {
    const list = claims.get(match.competitorItemId) ?? [];
    list.push(match);
    claims.set(match.competitorItemId, list);
  }

  const matches: MatchResult[] = [];
  const ambiguous: MatchResult[] = [];

  for (const match of candidates) {
    const claimants = claims.get(match.competitorItemId) ?? [];
    const collides = claimants.length > 1;

    if (match.status === 'auto' && !collides) {
      matches.push(match);
    } else {
      ambiguous.push({
        ...match,
        status: 'pending',
        method: collides ? 'collision' : match.method,
        confidence: collides ? 0.5 : match.confidence,
      });
    }
  }

  return {
    matches,
    ambiguous,
    unmatched,
    counts: {
      auto: matches.length,
      ambiguous: ambiguous.length,
      unmatched: unmatched.length,
    },
  };
}
