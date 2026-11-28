/**
 * Manual links (ADR-020).
 *
 * Some pages publish no brand or an unusual title, so the matcher puts them in
 * `unmatched` and refuses to guess. A human can attach such a catalogue row to
 * a competitor page. That link is the strongest evidence the product ever gets,
 * and it is stored as a normal `confirmed` decision.
 *
 * A decision with an empty competitorItemId means "ignore this row" — it stays
 * untracked and stops appearing in the queue.
 */

import type { DecisionStore } from '../confirm/decisions.js';
import { pairKey } from '../confirm/decisions.js';
import type { CatalogueItem, CompetitorItem, MatchResult } from '../types.js';

export const IGNORE_COMPETITOR = '';

export interface SourceRef {
  name: string;
  url: string;
}

export function applyLinks(
  decisions: DecisionStore,
  catalogue: CatalogueItem[],
  competitors: CompetitorItem[],
  existing: MatchResult[],
): MatchResult[] {
  const catalogueIds = new Set(catalogue.map((item) => item.id));
  const competitorByUrl = new Map(competitors.map((item) => [item.url, item]));
  const taken = new Set(existing.map((match) => pairKey(match.catalogueItemId, match.competitorItemId)));

  const linked: MatchResult[] = [];

  for (const decision of decisions) {
    if (decision.status !== 'confirmed') continue;
    if (!decision.competitorItemId) continue;
    if (!catalogueIds.has(decision.catalogueItemId)) continue;
    if (!competitorByUrl.has(decision.competitorItemId)) continue;
    if (taken.has(pairKey(decision.catalogueItemId, decision.competitorItemId))) continue;

    linked.push({
      catalogueItemId: decision.catalogueItemId,
      competitorItemId: decision.competitorItemId,
      tier: 3,
      method: 'linked',
      confidence: 1,
      // Promoted to `confirmed` by applyDecisions, which keeps the method.
      status: 'auto',
    });
  }

  return linked;
}

/** Catalogue rows the human told us to stop asking about. */
export function ignoredCatalogueIds(decisions: DecisionStore): Set<string> {
  return new Set(
    decisions
      .filter((decision) => decision.status === 'rejected' && decision.competitorItemId === IGNORE_COMPETITOR)
      .map((decision) => decision.catalogueItemId),
  );
}

export function sourcesOf(competitors: CompetitorItem[]): SourceRef[] {
  return competitors.map((item) => ({ name: item.competitorId, url: item.url }));
}
