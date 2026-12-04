/**
 * Shared types for the deterministic core.
 * Nothing in this file is allowed to depend on an LLM (ADR-010).
 */

export type Tier = 1 | 2 | 3 | 4;

export type MatchStatus = 'auto' | 'pending' | 'confirmed' | 'rejected';

export interface CatalogueItem {
  id: string;
  sku?: string | null;
  gtin?: string | null;
  brand?: string | null;
  title: string;
  packSize?: string | null;
  price: number;
  /** Optional buying cost, used for margin advice. Never shown to competitors. */
  cost?: number | null;
  currency: string;
  url?: string | null;
}

export interface CompetitorItem {
  id: string;
  competitorId: string;
  url: string;
  brand?: string | null;
  title: string;
  /** City/state/country, when the page or operator provides it. */
  location?: string | null;
  sku?: string | null;
  gtin?: string | null;
  packSize?: string | null;
  price: number;
  currency: string;
  inStock: boolean;
  capturedAt: string;
}

export interface MatchResult {
  catalogueItemId: string;
  competitorItemId: string;
  tier: Tier;
  method: string;
  confidence: number;
  /** Tier 3 must never auto-alert. See ADR-011. */
  status: MatchStatus;
}

export type FindingUnit = 'price' | 'position' | 'count';

export interface Finding {
  id: string;
  type: string;
  subjectId: string;
  /** Human label for the subject, used in prose. Never used for identity. */
  subjectLabel?: string;
  /** The product alone, without the competitor suffix. */
  productLabel?: string;
  /** Who the comparison is against, when known. */
  competitor?: string;
  competitorLocation?: string | null;
  oldValue: number | null;
  newValue: number | null;
  delta: number | null;
  unit: FindingUnit;
  sourceUrl?: string;
  confidence: number;
  ruleVersion: string;
  capturedAt: string;
}

export interface PricePoint {
  price: number;
  currency: string;
  inStock: boolean;
  capturedAt: string;
}

export interface MatchedSeries {
  catalogueItemId: string;
  competitorItemId: string;
  status: MatchStatus;
  /** The tenant's own selling price for the same product. */
  ourPrice: number;
  currency: string;
  sourceUrl: string;
  /** Ascending by capturedAt. Last element is the current state. */
  history: PricePoint[];
}

export interface RankSeries {
  keyword: string;
  ourUrl: string;
  /** Ascending by capturedAt. Last element is the current state. */
  history: Array<{ position: number; capturedAt: string }>;
  competitors?: Array<{
    url: string;
    history: Array<{ position: number; capturedAt: string }>;
  }>;
}

export interface RulesInput {
  now: string;
  matched: MatchedSeries[];
  ranks?: RankSeries[];
}
