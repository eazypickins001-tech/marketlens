/**
 * Opportunities: the deterministic layer under strategy.
 *
 * The LLM must never invent advice, so advice starts here as typed objects with
 * evidence attached. Each object is traceable to a keyword, a price, or a URL
 * we actually observed. If nothing fires, there is nothing to advise.
 *
 * Input shape mirrors what the rank tracker returns per keyword:
 * keyword, volume, position (null = not in tracked depth), ranking url.
 */

export const MIN_VOLUME = 100;

/** Pages that rank but should not: they cannibalise conversion intent. */
const UTILITY_PATHS = [
  '/login',
  '/signin',
  '/sign-in',
  '/signup',
  '/sign-up',
  '/register',
  '/cart',
  '/checkout',
  '/account',
  '/wp-admin',
  '/search',
  '/password',
];

export interface RankFact {
  keyword: string;
  volume: number | null;
  /** null means "not found in the tracked depth". */
  position: number | null;
  url: string | null;
  capturedAt: string;
}

export type OpportunityType = 'CONTENT_GAP' | 'RANK_GAP' | 'UTILITY_PAGE_RANKS';

export type Severity = 'high' | 'medium' | 'low';

export interface Opportunity {
  id: string;
  type: OpportunityType;
  keyword: string;
  severity: Severity;
  /** Everything the advice may cite. No other numbers are permitted. */
  evidence: Record<string, number | string | null>;
  /** Deterministic sentence, used when the model is unavailable or rejected. */
  summary: string;
}

export function isUtilityPath(url: string | null): boolean {
  if (!url) return false;
  let path: string;
  try {
    path = new URL(url, 'https://placeholder.invalid').pathname.toLowerCase();
  } catch {
    path = url.toLowerCase();
  }
  const trimmed = path.replace(/\/+$/, '') || '/';
  return UTILITY_PATHS.some((candidate) => trimmed === candidate || trimmed.startsWith(`${candidate}/`));
}

function severityFor(volume: number, position: number | null): Severity {
  if (volume >= 1000) return 'high';
  if (position === null || position > 10) return 'medium';
  return 'low';
}

function makeOpp(type: OpportunityType, fact: RankFact, severity: Severity, summary: string): Opportunity {
  return {
    id: `${type}:${fact.keyword}`,
    type,
    keyword: fact.keyword,
    severity,
    evidence: {
      keyword: fact.keyword,
      volume: fact.volume,
      position: fact.position,
      url: fact.url,
      capturedAt: fact.capturedAt,
    },
    summary,
  };
}

/** Every opportunity the rules can justify, most serious first. */
export function findOpportunities(ranks: RankFact[]): Opportunity[] {
  const out: Opportunity[] = [];

  for (const fact of ranks) {
    // No demand signal: silence is correct.
    if (fact.volume === null || fact.volume < MIN_VOLUME) continue;

    if (fact.position === null || fact.position > 20) {
      out.push(
        makeOpp(
          'CONTENT_GAP',
          fact,
          severityFor(fact.volume, fact.position),
          `You do not rank in the top 20 for "${fact.keyword}", which gets ${fact.volume} searches.`,
        ),
      );
      continue;
    }

    if (fact.position >= 4) {
      out.push(
        makeOpp(
          'RANK_GAP',
          fact,
          severityFor(fact.volume, fact.position),
          `You rank ${fact.position} for "${fact.keyword}". The first three places take most of the clicks.`,
        ),
      );
    }

    if (fact.position <= 3 && isUtilityPath(fact.url)) {
      out.push(
        makeOpp(
          'UTILITY_PAGE_RANKS',
          fact,
          fact.volume >= 500 ? 'high' : 'medium',
          `Your result for "${fact.keyword}" points at ${fact.url}, which is a utility page rather than a shop page.`,
        ),
      );
    }
  }

  const rank = { high: 0, medium: 1, low: 2 } as const;
  return out.sort((a, b) => {
    if (rank[a.severity] !== rank[b.severity]) return rank[a.severity] - rank[b.severity];
    const volumeA = typeof a.evidence.volume === 'number' ? a.evidence.volume : 0;
    const volumeB = typeof b.evidence.volume === 'number' ? b.evidence.volume : 0;
    if (volumeA !== volumeB) return volumeB - volumeA;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
