/**
 * Opportunities: the deterministic layer under strategy.
 *
 * The LLM must never invent advice, so advice starts here as typed objects with
 * evidence attached. Each object is traceable to a keyword, a price, or a URL we
 * actually observed. If nothing fires, there is nothing to advise.
 *
 * Two sources, one shape:
 *   ranks   - what the SEO tool reports per keyword
 *   prices  - what we matched between the catalogue and a competitor page
 */

export const MIN_VOLUME = 100;
export const MIN_PRICE_GAP_PCT = 10;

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

export interface PriceFact {
  /** SKU or product title. */
  subject: string;
  ourPrice: number;
  theirPrice: number;
  currency: string;
  status: string;
  capturedAt: string;
}

export type OpportunityType =
  | 'CONTENT_GAP'
  | 'RANK_GAP'
  | 'UTILITY_PAGE_RANKS'
  | 'PRICE_GAP_ABOVE'
  | 'PRICE_GAP_BELOW';

export type Severity = 'high' | 'medium' | 'low';

export interface Opportunity {
  id: string;
  type: OpportunityType;
  subject: string;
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

function rankSeverity(volume: number, position: number | null): Severity {
  if (volume >= 1000) return 'high';
  if (position === null || position > 10) return 'medium';
  return 'low';
}

export function findRankOpportunities(ranks: RankFact[]): Opportunity[] {
  const out: Opportunity[] = [];

  for (const fact of ranks) {
    // No demand signal: silence is correct.
    if (fact.volume === null || fact.volume < MIN_VOLUME) continue;

    if (fact.position === null || fact.position > 20) {
      out.push({
        id: `CONTENT_GAP:${fact.keyword}`,
        type: 'CONTENT_GAP',
        subject: fact.keyword,
        severity: rankSeverity(fact.volume, fact.position),
        evidence: {
          keyword: fact.keyword,
          volume: fact.volume,
          position: fact.position,
          url: fact.url,
          capturedAt: fact.capturedAt,
        },
        summary: `You do not rank in the top 20 for "${fact.keyword}", which gets ${fact.volume} searches.`,
      });
      continue;
    }

    if (fact.position >= 4) {
      out.push({
        id: `RANK_GAP:${fact.keyword}`,
        type: 'RANK_GAP',
        subject: fact.keyword,
        severity: rankSeverity(fact.volume, fact.position),
        evidence: {
          keyword: fact.keyword,
          volume: fact.volume,
          position: fact.position,
          url: fact.url,
          capturedAt: fact.capturedAt,
        },
        summary: `You rank ${fact.position} for "${fact.keyword}". The first three places take most of the clicks.`,
      });
    }

    if (fact.position <= 3 && isUtilityPath(fact.url)) {
      out.push({
        id: `UTILITY_PAGE_RANKS:${fact.keyword}`,
        type: 'UTILITY_PAGE_RANKS',
        subject: fact.keyword,
        severity: fact.volume >= 500 ? 'high' : 'medium',
        evidence: {
          keyword: fact.keyword,
          volume: fact.volume,
          position: fact.position,
          url: fact.url,
          capturedAt: fact.capturedAt,
        },
        summary: `Your result for "${fact.keyword}" points at ${fact.url}, which is a utility page rather than a shop page.`,
      });
    }
  }

  return sortOpportunities(out);
}

export function findPriceOpportunities(prices: PriceFact[]): Opportunity[] {
  const out: Opportunity[] = [];

  for (const fact of prices) {
    // Only matches a human or a tier 1-2 auto-match accepted.
    if (fact.status !== 'auto' && fact.status !== 'confirmed') continue;
    if (fact.theirPrice <= 0 || fact.ourPrice <= 0) continue;

    const gapPct = Math.round(((fact.ourPrice - fact.theirPrice) / fact.theirPrice) * 1000) / 10;
    if (Math.abs(gapPct) < MIN_PRICE_GAP_PCT) continue;

    const above = gapPct > 0;
    out.push({
      id: `PRICE_GAP:${fact.subject}`,
      type: above ? 'PRICE_GAP_ABOVE' : 'PRICE_GAP_BELOW',
      subject: fact.subject,
      severity: Math.abs(gapPct) >= 25 ? 'high' : 'medium',
      evidence: {
        subject: fact.subject,
        ourPrice: fact.ourPrice,
        theirPrice: fact.theirPrice,
        gapPct,
        currency: fact.currency,
        capturedAt: fact.capturedAt,
      },
      summary: above
        ? `You charge ${fact.ourPrice} ${fact.currency} for "${fact.subject}" where a competitor charges ${fact.theirPrice}.`
        : `You charge ${fact.ourPrice} ${fact.currency} for "${fact.subject}", below a competitor at ${fact.theirPrice}.`,
    });
  }

  return sortOpportunities(out);
}

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 } as const;

/** Everything the rules can justify, most serious first. Deterministic order. */
function sortOpportunities(list: Opportunity[]): Opportunity[] {
  return list.sort((a, b) => {
    if (SEVERITY_RANK[a.severity] !== SEVERITY_RANK[b.severity]) {
      return SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    }
    const volumeA = typeof a.evidence.volume === 'number' ? a.evidence.volume : 0;
    const volumeB = typeof b.evidence.volume === 'number' ? b.evidence.volume : 0;
    if (volumeA !== volumeB) return volumeB - volumeA;
    const gapA = typeof a.evidence.gapPct === 'number' ? Math.abs(a.evidence.gapPct) : 0;
    const gapB = typeof b.evidence.gapPct === 'number' ? Math.abs(b.evidence.gapPct) : 0;
    if (gapA !== gapB) return gapB - gapA;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function findAllOpportunities(input: {
  ranks?: RankFact[];
  prices?: PriceFact[];
}): Opportunity[] {
  return sortOpportunities([
    ...findRankOpportunities(input.ranks ?? []),
    ...findPriceOpportunities(input.prices ?? []),
  ]);
}
