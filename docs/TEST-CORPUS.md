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

### 2026-11-28 — plain HTTP client (residential IP)

| Store | HTTP | Bytes | Note |
|---|---|---|---|
| sahasraelectronics.rw | 200 | 55,227 | Live |
| migro.co.rw | 500 | 7,309 | Over bandwidth quota (`509 Bandwidth Limit Exceeded` page) |
| kigalidiscount.com | 429 | 18 | Shopify bot protection |
| murukali.com | 429 | 18 | Shopify bot protection |

### 2026-11-28 — Chrome via sockpuppetbrowser (server IP, Contabo)

| Store | HTTP | Rendered bytes | Prices via regex | Note |
|---|---|---|---|---|
| sahasraelectronics.rw | 200 | 53,915 | 0 | Renders; price not in `5,000 Rwf` form |
| kigalidiscount.com | 200 | 377,833 | 0 | Renders; price not currency-suffixed |
| murukali.com | 200 | 1,265,127 | 4 | `5000 Rwf`, `50,000 Rwf` — **chain confirmed** |

**Two findings that change the plan**

1. **IP reputation, not the browser, decides the 429.** The same Shopify pages
   that returned 429 to the residential IP returned 200 to the Contabo IP.
   Anti-bot is therefore a per-host, per-IP risk to be monitored — not a fixed
   browser problem.
2. **A currency-suffixed regex is not enough.** Two of three pages render a
   price that has no adjacent currency token. Extraction needs a DOM-aware
   path (schema.org `offers.price` / meta tags first), with a currency-anchored
   text scan as the fallback. See `src/core/price.ts`.

### 2026-11-28 — structured data inspection

| Store | Price meta tags | JSON-LD price | Text form |
|---|---|---|---|
| kigalidiscount.com | `product:price:amount=35,000`, `product:price:currency=RWF` | yes, 35,000 | `Price: 35,000 RF` |
| sahasraelectronics.rw | **none** | **none** | no price on the page (spec sheet) |

**Conclusions**
- Shopify storefronts expose both a meta pair and JSON-LD → extraction is exact.
- **`RF` is a real Rwandan currency abbreviation** (`35,000 RF`) that no generic
  regex knows. Added to the alias table.
- sahasraelectronics.rw is a **Rank** target only. It has no price, so it can
  never be a Watch target — a paid customer would otherwise get silent zeros.
- `src/core/extract.ts` now implements: meta → JSON-LD → text, in that order.

---

## Rules

- Public pages only. Respect `robots.txt`.
- Rate-limit to ordinary human browsing speed.
- Store extracted facts, not full page copies.
- Remove a store from the corpus on request.
