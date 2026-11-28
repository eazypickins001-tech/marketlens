# Matching

The moat. Deterministic first, LLM only as a tie-breaker, human confirms before anything alerts.

---

## 1. Inputs

**Customer catalogue** (CSV or Shopify product export):
`sku, gtin, brand, title, variant, pack_size, price, currency, url`

**Competitor pages** — discovered from the customer's competitor list: product URLs, or a category page we expand into product URLs.

---

## 2. Tiers

| Tier | Method | Confidence | Behaviour |
|---|---|---|---|
| 1 | Exact **GTIN / UPC / EAN / SKU** match | 1.00 | Auto-accept, no confirm needed |
| 2 | **Brand + normalised title** exact match | 0.95 | Auto-accept |
| 3 | Brand exact **+** title token overlap ≥ 0.85 **+** same category **+** price ratio within 0.33–3.0 | 0.80 | **Confirm queue.** LLM may suggest with rationale. Never auto-accept |
| 4 | Anything below tier 3 | — | **Unmatched. Never alerts.** Shown to the user with a reason |

**Normalisation** (deterministic, in this order): lowercase → strip accents → collapse whitespace → strip promo tokens ("sale", "new", "-20%", "free shipping") → extract pack size (`2 x 500ml`, `1kg`, `500 g`) → canonical unit → remove punctuation.

**Pack-size rule:** if pack sizes differ but unit price is computable, compare **unit price**, not pack price. If a pack size cannot be parsed, the pair is tier 4 — not a guess.

---

## 3. Confirm flow

1. Customer imports a catalogue → we return matched / ambiguous / unmatched counts.
2. Ambiguous pairs are shown as tasks: *"Is this the same product?"* with both titles, both images, both prices.
3. Customer confirms or rejects. **One confirmation per pair is enough** — it persists.
4. Only confirmed (or tier-1/2) pairs can produce alerts.

**Hard rule: no alert ever fires on an unconfirmed pair.** Not on a promise, not on a high-confidence guess.

---

## 4. Data model

```
catalogue_item  (id, tenant_id, sku, gtin, brand, title_norm, pack_size, currency, url)
competitor_item (id, tenant_id, competitor_id, url, title_norm, brand, price, currency, captured_at)
match           (id, tenant_id, catalogue_item_id, competitor_item_id,
                 tier, method, confidence, status, confirmed_by, confirmed_at,
                 rejected_reason, created_at)
price_history   (id, tenant_id, competitor_item_id, price, currency, in_stock, captured_at)
finding         (id, tenant_id, type, subject_id, old_value, new_value, delta,
                 source_url, confidence, rule_version, created_at, narrative_id)
```

`match.method` records exactly which tier fired, so precision can be measured per tier — not just overall.

---

## 5. Feedback loop

Every confirm and reject is stored with the pair's features. The matcher re-scores tier-3 candidates using tenant-specific accept/reject history.

This is the compounding asset: **it is not in the upstream repo, it is not in any fork, and it improves with every customer.** A competitor can clone the code this afternoon and still not have it.

---

## 6. Metrics (measured on `docs/TEST-CORPUS.md`)

| Metric | Target | Gate |
|---|---|---|
| Precision, auto-accepted (tiers 1–2) | ≥ 95% | Phase 1 |
| False alerts on confirmed pairs | **0** | Phase 1 |
| Ambiguous pairs surfaced as tasks | 100% | Phase 1 |
| Customer confirm completion within 24h | > 80% | Phase 2 |
| Rejected pairs re-offered later | 0 | Phase 1 |
| Tier-4 correctly left unmatched | > 90% | Phase 4 |

Precision is measured by sampling and manual review, per tier. If auto-accepted precision drops below 95%, **tighten the tier — do not add an LLM to fix it.**

---

## 7. Failure modes and responses

| Failure | Response |
|---|---|
| Competitor restructures URLs | Old `competitor_item` marked stale; re-discovery task; history kept, not deleted |
| Same product, different pack size | Unit-price comparison; if not parseable → tier 4 |
| Competitor shows "from $X" ranges | Store the range; alert on change; never compare a range to a single price |
| Currency mismatch | Convert at capture time; store both original and converted; never re-convert history retroactively |
| Out of stock | Store `in_stock=false`; emit `STOCK_OUT` finding; do not emit a price drop to zero |
| Multi-variant page | One `competitor_item` per variant; never one price for the page |

---

## 8. Manual linking (ADR-020)

Some pages publish neither a brand nor a usable title. Those rows go to
`unmatched` — and now to the queue, with `method = "unmatched"`.

```
confirm.js list                       # shows pairs to approve and rows to link
confirm.js link 3 1                   # row 3 → source 1 from the last run
confirm.js ignore 4                   # stop asking about row 4
```

A link is stored as a `confirmed` decision, so it is permanent and counts in the
match graph. The brief recreates it each run with `method = "linked"`.

**Rule:** a link may only target a URL fetched in the last run (`data/sources.json`).
Pointing at a page we do not monitor would create an alert that can never fire.

**Why this instead of loosening tier 3:** precision. A wrong link yields a
confident wrong alert, which is worse than an honest gap.

---

## 9. Explicit non-goals (Phase 1)

- Tier-4 automatic matching
- Cross-lingual matching
- Image-based matching
- Automatic catalogue discovery without customer input
- Public API imports (CSV + Shopify only)
