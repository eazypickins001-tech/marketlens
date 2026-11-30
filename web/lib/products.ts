/**
 * Product pricing (ADR-030).
 *
 * PriceLens, RankLens and the Bundle are separate products that share one
 * account. A plan is a (product, tier) pair, so the same tier name means
 * different limits in each product.
 *
 * Deliberately free of framework imports so it can be unit-tested directly.
 */

export type Tier = 'starter' | 'growth' | 'agency';
export type ProductId = 'pricelens' | 'ranklens' | 'bundle';

export interface ProductInfo {
  id: ProductId;
  name: string;
  blurb: string;
}

export interface ProductLimits {
  competitors?: number;
  catalogueRows?: number;
  keywords?: number;
}

export interface ProductPlan {
  product: ProductId;
  tier: Tier;
  priceUsd: number;
  limits: ProductLimits;
}

export const PRODUCTS: Record<ProductId, ProductInfo> = {
  pricelens: {
    id: 'pricelens',
    name: 'PriceLens',
    blurb: 'What your competitors charge, and what changed this week.',
  },
  ranklens: {
    id: 'ranklens',
    name: 'RankLens',
    blurb: 'Where you rank, what competitors rank for, and what to fix.',
  },
  bundle: {
    id: 'bundle',
    name: 'PriceLens + RankLens',
    blurb: 'Both datasets, and one strategy memo built from them.',
  },
};

export const PRODUCT_ORDER: ProductId[] = ['pricelens', 'ranklens', 'bundle'];
export const TIER_ORDER: Tier[] = ['starter', 'growth', 'agency'];

export const PRODUCT_PLANS: Record<ProductId, Record<Tier, ProductPlan>> = {
  pricelens: {
    starter: { product: 'pricelens', tier: 'starter', priceUsd: 19, limits: { competitors: 5, catalogueRows: 50 } },
    growth: { product: 'pricelens', tier: 'growth', priceUsd: 49, limits: { competitors: 20, catalogueRows: 500 } },
    agency: { product: 'pricelens', tier: 'agency', priceUsd: 99, limits: { competitors: 100, catalogueRows: 2000 } },
  },
  ranklens: {
    starter: { product: 'ranklens', tier: 'starter', priceUsd: 29, limits: { keywords: 100 } },
    growth: { product: 'ranklens', tier: 'growth', priceUsd: 79, limits: { keywords: 500 } },
    agency: { product: 'ranklens', tier: 'agency', priceUsd: 129, limits: { keywords: 2000 } },
  },
  bundle: {
    starter: {
      product: 'bundle',
      tier: 'starter',
      priceUsd: 39,
      limits: { competitors: 5, catalogueRows: 50, keywords: 100 },
    },
    growth: {
      product: 'bundle',
      tier: 'growth',
      priceUsd: 109,
      limits: { competitors: 20, catalogueRows: 500, keywords: 500 },
    },
    agency: {
      product: 'bundle',
      tier: 'agency',
      priceUsd: 199,
      limits: { competitors: 100, catalogueRows: 2000, keywords: 2000 },
    },
  },
};

export function isProductId(value: string): value is ProductId {
  return value === 'pricelens' || value === 'ranklens' || value === 'bundle';
}

export function isTier(value: string): value is Tier {
  return value === 'starter' || value === 'growth' || value === 'agency';
}

export function planFor(product: string, tier: string): ProductPlan {
  const safeProduct: ProductId = isProductId(product) ? product : 'pricelens';
  const safeTier: Tier = isTier(tier) ? tier : 'starter';
  return PRODUCT_PLANS[safeProduct][safeTier];
}

/** What buying both separately would cost, for the bundle discount. */
export function separateCost(tier: Tier): number {
  return PRODUCT_PLANS.pricelens[tier].priceUsd + PRODUCT_PLANS.ranklens[tier].priceUsd;
}

export function bundleDiscountPct(tier: Tier): number {
  const bundle = PRODUCT_PLANS.bundle[tier].priceUsd;
  const separate = separateCost(tier);
  return Math.round(((separate - bundle) / separate) * 1000) / 10;
}

export function formatLimit(plan: ProductPlan): string {
  const parts: string[] = [];
  if (plan.limits.competitors !== undefined) parts.push(`${plan.limits.competitors} competitor pages`);
  if (plan.limits.catalogueRows !== undefined) parts.push(`${plan.limits.catalogueRows.toLocaleString('en-US')} products`);
  if (plan.limits.keywords !== undefined) parts.push(`${plan.limits.keywords.toLocaleString('en-US')} keywords`);
  return parts.join(' · ');
}
