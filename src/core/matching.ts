/**
 * Deterministic product matching (ADR-011).
 *
 * Tier 1  exact GTIN/SKU          confidence 1.00  auto
 * Tier 2  brand + normalised title 0.95  auto
 * Tier 3  brand + fuzzy + price    0.80  pending  <- never auto-alerts
 * Tier 4  everything else          unmatched, never alerts
 */

import {
  baseAmount,
  baseUnit,
  extractPackSize,
  keyOf,
  normalizeTitle,
  tokenOverlap,
} from './normalize.js';
import type { CatalogueItem, CompetitorItem, MatchResult } from '../types.js';

export const TIER3_MIN_OVERLAP = 0.85;
export const TIER3_PRICE_MIN_RATIO = 0.33;
export const TIER3_PRICE_MAX_RATIO = 3.0;

function priceRatioOk(ourPrice: number, theirPrice: number, currencyA: string, currencyB: string): boolean {
  if (currencyA.toUpperCase() !== currencyB.toUpperCase()) {
    // Cannot compare across currencies without a rate. Do not guess.
    return true;
  }
  if (ourPrice <= 0 || theirPrice <= 0) return false;
  const ratio = theirPrice / ourPrice;
  return ratio >= TIER3_PRICE_MIN_RATIO && ratio <= TIER3_PRICE_MAX_RATIO;
}

function packCompatible(cat: CatalogueItem, comp: CompetitorItem): boolean {
  const a = extractPackSize(cat.packSize ?? cat.title);
  const b = extractPackSize(comp.packSize ?? comp.title);
  if (!a || !b) return true; // cannot verify; still requires human confirmation
  if (baseUnit(a) !== baseUnit(b)) return false;
  const amountA = baseAmount(a);
  const amountB = baseAmount(b);
  if (amountA <= 0 || amountB <= 0) return false;
  const ratio = amountB / amountA;
  return ratio >= 0.5 && ratio <= 2;
}

/**
 * Score a single candidate pair. Returns null when the pair must stay unmatched.
 */
export function matchPair(cat: CatalogueItem, comp: CompetitorItem): MatchResult | null {
  const gtinCat = keyOf(cat.gtin);
  const gtinComp = keyOf(comp.gtin);
  if (gtinCat && gtinComp && gtinCat === gtinComp) {
    return build(cat, comp, 1, 'gtin', 1.0, 'auto');
  }

  const skuCat = keyOf(cat.sku);
  const skuComp = keyOf(comp.sku);
  if (skuCat && skuComp && skuCat === skuComp) {
    return build(cat, comp, 1, 'sku', 1.0, 'auto');
  }

  const brandCat = keyOf(cat.brand);
  const brandComp = keyOf(comp.brand);
  const titleCat = normalizeTitle(cat.title);
  const titleComp = normalizeTitle(comp.title);

  if (brandCat.length > 0 && brandCat === brandComp && titleCat === titleComp) {
    return build(cat, comp, 2, 'brand+title', 0.95, 'auto');
  }

  if (brandCat.length > 0 && brandCat === brandComp) {
    const overlap = tokenOverlap(cat.title, comp.title);
    if (overlap >= TIER3_MIN_OVERLAP) {
      const priceOk = priceRatioOk(cat.price, comp.price, cat.currency, comp.currency);
      if (priceOk && packCompatible(cat, comp)) {
        return build(cat, comp, 3, 'brand+title+price', 0.8, 'pending');
      }
    }
  }

  return null; // tier 4: unmatched, never alerts
}

function build(
  cat: CatalogueItem,
  comp: CompetitorItem,
  tier: MatchResult['tier'],
  method: string,
  confidence: number,
  status: MatchResult['status'],
): MatchResult {
  return {
    catalogueItemId: cat.id,
    competitorItemId: comp.id,
    tier,
    method,
    confidence,
    status,
  };
}

/**
 * Match one catalogue item against many competitors.
 * Deterministic ordering: lowest tier first, then highest confidence, then id.
 */
export function matchBest(cat: CatalogueItem, comps: CompetitorItem[]): MatchResult | null {
  const candidates: MatchResult[] = [];
  for (const comp of comps) {
    const result = matchPair(cat, comp);
    if (result) candidates.push(result);
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return a.competitorItemId.localeCompare(b.competitorItemId);
  });

  return candidates[0] ?? null;
}

/** A match may produce an alert only when it was accepted by a human or by tier 1-2. */
export function canAlert(status: MatchResult['status'] | string): boolean {
  return status === 'auto' || status === 'confirmed';
}
