# Growth plans (coupons)

List prices are fixed at **$19 / $49 / $99**. Africa is discounted with coupons, never with a different price list. See ADR-013.

---

## 1. Why coupons, not regional pricing

- A regional price list becomes a permanent ceiling and a support argument ("why does he pay less?").
- A coupon is **time-boxed, auditable, revocable**, and expires on its own.
- Coupons must work for **bank transfer and mobile money**, so they live in our DB - not only in Stripe.

---

## 2. Offer catalogue

| Code | Kind | Value | Constraints | Purpose |
|---|---|---|---|---|
| `FOUNDING10` | lifetime percent | 30% | max 10 redemptions, first cohort, never reissued | Reward the first believers |
| `AFRICA50` | percent, time-boxed | 50% for 3 months | country ∈ Africa tier 1–2, expires 90 days after issue | Acquisition |
| `AGENCY20` | recurring percent | 20% | partner accounts only | Rev-share channel |
| `WINBACK3` | free months | 1 month | one per churned account, 60-day window | Reactivation |

Rules:
- Only **one** coupon per subscription at a time.
- Time-boxed discounts expire automatically; a customer is never surprised.
- Lifetime discounts are capped by **redemption count**, not by date.
- A coupon never discounts the `$49` setup fee unless it says so explicitly.

---

## 3. Schema

```
coupon        (id, code, kind, value, currency, max_redemptions, redeemed_count,
               country_scope, plan_scope, valid_from, valid_to, active)
redemption    (id, coupon_id, tenant_id, applied_at, expires_at, revoked_at, revoke_reason)
```

- `kind ∈ {percent_lifetime, percent_timed, fixed, free_months}`
- `country_scope` is a list of ISO codes, or `*` for all.
- Codes are case-insensitive, single-use per tenant.

---

## 4. Redemption flow

1. Validate: exists, active, within `valid_from/to`, under `max_redemptions`, country matches, plan matches, not already used by this tenant.
2. Write `redemption` with `expires_at` for timed kinds.
3. Apply to the rail: Stripe coupon if card; a **manual credit** line if bank/MoMo.
4. Emit `coupon_redeemed` to PostHog (`code`, `kind` only).

**Expiry job:** daily, revert subscriptions whose `redemption.expires_at` has passed, after one reminder email 7 days before.

---

## 5. MRR reporting rules

This exists so the Phase 3 gate can't be gamed.

| Line | Definition |
|---|---|
| **List-price MRR** | Sum of plan list prices × active tenants. **This is the gate number.** |
| Promo MRR | Actual collected, after coupons |
| Discount depth | Promo MRR ÷ List-price MRR |
| Net MRR | Promo MRR − refunds |

**Phase 3 exit requires list-price MRR ≥ $190**, regardless of what was actually collected. A tenant at 50% off still counts $19.

---

## 6. Monthly review

- Redemption count per code.
- Discount depth (target: < 25% of list-price MRR).
- Conversion of `AFRICA50` users at expiry - the only number that proves the promo worked.
- Any code with zero redemptions after 60 days is deleted, not left to rot.

---

## 7. What we will not do

- Permanent price cuts.
- "Pay what you want".
- Discounts negotiated per deal without a code (unpriceable and unauditable).
- Discounting the setup fee to close - it exists to pay for matching work.
