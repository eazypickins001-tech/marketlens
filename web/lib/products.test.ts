import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PRODUCT_PLANS,
  PRODUCTS,
  TIER_ORDER,
  bundleDiscountPct,
  formatLimit,
  planFor,
  separateCost,
} from './products.ts';

test('prices match the ADR-030 table', () => {
  assert.deepEqual(TIER_ORDER.map((t) => PRODUCT_PLANS.pricelens[t].priceUsd), [19, 49, 99]);
  assert.deepEqual(TIER_ORDER.map((t) => PRODUCT_PLANS.ranklens[t].priceUsd), [29, 79, 129]);
  assert.deepEqual(TIER_ORDER.map((t) => PRODUCT_PLANS.bundle[t].priceUsd), [39, 109, 199]);
});

test('the bundle is cheaper than buying both, at every tier', () => {
  for (const tier of TIER_ORDER) {
    const bundle = PRODUCT_PLANS.bundle[tier].priceUsd;
    assert.ok(bundle < separateCost(tier), `${tier}: ${bundle} should be below ${separateCost(tier)}`);
  }
});

test('the bundle discount stays between 10 and 20 percent', () => {
  for (const tier of TIER_ORDER) {
    const discount = bundleDiscountPct(tier);
    assert.ok(discount >= 10 && discount <= 20, `${tier}: ${discount}%`);
  }
});

test('bundle limits are the union of both products', () => {
  for (const tier of TIER_ORDER) {
    const bundle = PRODUCT_PLANS.bundle[tier].limits;
    const price = PRODUCT_PLANS.pricelens[tier].limits;
    const rank = PRODUCT_PLANS.ranklens[tier].limits;
    assert.equal(bundle.competitors, price.competitors);
    assert.equal(bundle.catalogueRows, price.catalogueRows);
    assert.equal(bundle.keywords, rank.keywords);
  }
});

test('limits grow with tier inside each product', () => {
  for (const product of ['pricelens', 'ranklens'] as const) {
    assert.ok((PRODUCT_PLANS[product].starter.limits.keywords ?? 0) <= (PRODUCT_PLANS[product].growth.limits.keywords ?? 0));
    assert.ok((PRODUCT_PLANS[product].starter.limits.competitors ?? 0) <= (PRODUCT_PLANS[product].growth.limits.competitors ?? 0));
  }
});

test('unknown product or tier falls back to the cheapest PriceLens plan', () => {
  const plan = planFor('nonsense', 'nonsense');
  assert.equal(plan.product, 'pricelens');
  assert.equal(plan.tier, 'starter');
  assert.equal(plan.priceUsd, 19);
});

test('every product has a name and a blurb', () => {
  for (const product of Object.values(PRODUCTS)) {
    assert.ok(product.name.length > 0);
    assert.ok(product.blurb.length > 0);
  }
});

test('formatLimit names what each product actually limits', () => {
  assert.match(formatLimit(PRODUCT_PLANS.pricelens.starter), /competitor pages/);
  assert.match(formatLimit(PRODUCT_PLANS.ranklens.starter), /keywords/);
  const bundle = formatLimit(PRODUCT_PLANS.bundle.growth);
  assert.match(bundle, /competitor pages/);
  assert.match(bundle, /keywords/);
});
