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

import type { AiAnswerFact } from '../ingest/ai-visibility.js';
import { formatMoney } from './format.js';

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
  /** Only "trusted" rank facts may produce advice. */
  verificationState?: string;
  confidence?: string;
  serpFeatures?: string[];
  /** Display range for an unconfirmed position. */
  positionMin?: number | null;
  positionMax?: number | null;
}

export interface PriceFact {
  /** SKU or product title. */
  subject: string;
  ourPrice: number;
  theirPrice: number;
  currency: string;
  status: string;
  capturedAt: string;
  /** Who we are comparing against, when the match knows. */
  competitor?: string;
  competitorLocation?: string | null;
  competitorUrl?: string | null;
  /** Our own product page, so the reader can check both sides. */
  ourUrl?: string | null;
  /** Buying cost, when the catalogue has one. Never leaves the brief. */
  cost?: number | null;
  /** Tenant margin floor, as a percentage. */
  floorPct?: number | null;
}

export type OpportunityType =
  | 'CONTENT_GAP'
  | 'RANK_GAP'
  | 'UTILITY_PAGE_RANKS'
  | 'PRICE_GAP_ABOVE'
  | 'PRICE_GAP_BELOW'
  | 'AI_ANSWER_GAP';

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

/**
 * Rough CTR by position, used only for a clearly labelled estimate. Published
 * click-through studies land in this shape; it is not a promise about this
 * shop's traffic.
 */
const CTR_BY_POSITION = [0.28, 0.15, 0.11, 0.08, 0.06, 0.05, 0.04, 0.03, 0.03, 0.02];
const CTR_TOP_THREE =
  (CTR_BY_POSITION[0] ?? 0) + (CTR_BY_POSITION[1] ?? 0) + (CTR_BY_POSITION[2] ?? 0);

function ctrAt(position: number | null): number {
  if (position === null || position > CTR_BY_POSITION.length) return 0.01;
  return CTR_BY_POSITION[Math.max(0, position - 1)] ?? 0.01;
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
    // A move the tracker could not verify must never become advice.
    if (fact.verificationState && fact.verificationState !== 'trusted') continue;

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
      const estimatedClicks = Math.max(
        1,
        Math.round(fact.volume * (CTR_TOP_THREE - ctrAt(fact.position))),
      );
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
          estimatedClicks,
          capturedAt: fact.capturedAt,
        },
        summary: `You rank #${fact.position} for "${fact.keyword}". The first three places take most of the clicks, so roughly ${estimatedClicks} clicks a month are going to the pages above you.`,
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
    const competitor = fact.competitor ?? 'a competitor';
    const gap = Math.abs(gapPct);

    const cost = fact.cost ?? null;
    const marginPct =
      above && cost !== null && cost > 0 && fact.theirPrice > 0
        ? Math.round(((fact.theirPrice - cost) / fact.theirPrice) * 1000) / 10
        : null;
    const floorPct = fact.floorPct ?? null;
    const marginSafe =
      marginPct === null || floorPct === null ? null : marginPct >= floorPct;
    const marginNote =
      marginPct !== null
        ? ` Matching their price leaves ${marginPct}% margin${
            floorPct !== null
              ? `, ${marginSafe ? 'above' : 'below'} your ${floorPct}% floor`
              : ''
          }.`
        : '';

    out.push({
      id: `PRICE_GAP:${fact.subject}`,
      type: above ? 'PRICE_GAP_ABOVE' : 'PRICE_GAP_BELOW',
      subject: fact.subject,
      severity: gap >= 25 ? 'high' : 'medium',
      evidence: {
        subject: fact.subject,
        ourPrice: fact.ourPrice,
        theirPrice: fact.theirPrice,
        gapPct,
        currency: fact.currency,
        competitor,
        competitorLocation: fact.competitorLocation ?? null,
        competitorUrl: fact.competitorUrl ?? null,
        ourUrl: fact.ourUrl ?? null,
        marginPct,
        floorPct,
        marginSafe: marginSafe === null ? null : marginSafe ? 1 : 0,
        capturedAt: fact.capturedAt,
      },
      summary: above
        ? `You charge ${formatMoney(fact.ourPrice, fact.currency)} for "${fact.subject}", where ${competitor} charges ${formatMoney(fact.theirPrice, fact.currency)}. You are ${gap}% above them.${marginNote}`
        : `You charge ${formatMoney(fact.ourPrice, fact.currency)} for "${fact.subject}", below ${competitor} at ${formatMoney(fact.theirPrice, fact.currency)}. You are ${gap}% cheaper.`,
    });
  }

  return sortOpportunities(out);
}

export function findAiOpportunities(facts: AiAnswerFact[]): Opportunity[] {
  const out: Opportunity[] = [];

  for (const fact of facts) {
    if (fact.answers < 1) continue;

    out.push({
      id: `AI_ANSWER_GAP:${fact.prompt}`,
      type: 'AI_ANSWER_GAP',
      subject: fact.prompt,
      // A competitor being named instead of us is the serious version.
      severity: fact.competitor ? 'high' : 'medium',
      evidence: {
        prompt: fact.prompt,
        engines: fact.absentEngines.join(', '),
        engineCount: fact.absentEngines.length,
        answers: fact.answers,
        citations: fact.citations,
        competitor: fact.competitor,
        capturedAt: fact.capturedAt,
      },
      summary: fact.competitor
        ? `AI assistants answer "${fact.prompt}" without mentioning you, while ${fact.competitor} is named. ${fact.answers} answer(s) checked.`
        : `AI assistants answer "${fact.prompt}" without mentioning you. ${fact.answers} answer(s) checked.`,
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
  ai?: AiAnswerFact[];
}): Opportunity[] {
  return sortOpportunities([
    ...findRankOpportunities(input.ranks ?? []),
    ...findPriceOpportunities(input.prices ?? []),
    ...findAiOpportunities(input.ai ?? []),
  ]);
}
