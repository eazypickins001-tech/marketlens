# Test corpus

Five real, public African storefronts used to prove the matcher against messy reality. No customer data, no login, no scraping beyond ordinary public pages.

Phase 0 deliverable. Phase 1 exit criterion depends on it.

---

## Selection rules

- Publicly visible product catalogue, no login required.
- Real competitor overlap (another store selling the same goods).
- Contains the mess we must survive: variants, pack sizes, currencies, "from $X" ranges, out-of-stock items.
- Mix of platform: Shopify, WooCommerce, custom.
- Different countries, to exercise currency handling.

---

## Corpus

| # | Store | URL | Country | Currency | Platform | Why chosen |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |

---

## Per-store evidence to record

For each store, capture **20 SKUs** and their competitor equivalents:

| Field | Required |
|---|---|
| `sku`, `gtin` (if present), `brand`, `title`, `pack_size`, `price`, `currency`, `url` | yes |
| Competitor URL for the same product | yes |
| Known-correct match (ground truth) | yes — this is what precision is measured against |
| Deliberate traps | variants, pack-size differences, "from" ranges, stale listings |

---

## Precision harness

1. Hand-label ground truth for the 20 SKUs per store (100 pairs total).
2. Run the matcher.
3. Compute, **per tier**: precision, recall, and count of pairs left unmatched.
4. Any false positive in tiers 1–2 is a release blocker.
5. Store the labelled set in the repo so it can be re-run on every change.

**Gate:** ≥ 95% precision on auto-accepted pairs, 0 false alerts on confirmed pairs, before any customer is onboarded.

---

## Probe log

### 2026-11-28 — first pass

| Store | HTTP | Bytes | Note |
|---|---|---|---|
| sahasraelectronics.rw | 200 | 55,227 | **Usable.** Live, static-ish, price present |
| migro.co.rw | 500 | 7,309 | Site over bandwidth quota (`509 Bandwidth Limit Exceeded` page). Unusable |
| kigalidiscount.com | 429 | 18 | Shopify rate-limit / bot protection |
| murukali.com | 429 | 18 | Shopify rate-limit / bot protection |

**Implication:** anti-bot handling is not an edge case here — two of the four
candidates refuse a normal client outright. Watch must fetch through the
browser service, with realistic headers and per-domain backoff. A 429 is a
"try later", never a price movement.

---

## Rules

- Public pages only. Respect `robots.txt`.
- Rate-limit to ordinary human browsing speed.
- Store extracted facts, not full page copies.
- Remove a store from the corpus on request.
