# Third-party notices

We sell our own product, but it is built on other people's work. These obligations are cheap to meet and expensive to miss.

**Rule: no licence means no rights.** A repo without a LICENSE file is all rights reserved and must not be copied.

---

## In use

### changedetection.io — Apache License 2.0
`dgtlmoon/changedetection.io` (36.1k★) · our fork: `eazypickins001-tech/changedetection.io`

Obligations:
- Retain the licence text and `NOTICE` file if one exists.
- State any files **we modified**.
- Do not use "changedetection.io" or its marks to imply endorsement of MarketLens.

Permitted: commercial use, modification, distribution, private use. No copyleft on our own code.

### open-seo — MIT
`every-app/open-seo` (29.1k★) · our fork: `eazypickins001-tech/open-seo`

Obligations:
- Keep the copyright notice and permission notice in all copies and substantial portions.
- This is satisfied by retaining `LICENSE`.

Permitted: commercial use, sublicensing, modification. No obligation to publish our changes.

### price-parser — BSD 3-Clause
`scrapinghub/price-parser` (352★)

Obligations: retain copyright notice, the three conditions, and the disclaimer. **Do not use contributor names to endorse MarketLens.**

### crawlee — Apache License 2.0
`apify/crawlee` (26.6k★) — fetch/anti-bot escalation layer.

Obligations: same as Apache-2.0 above.

---

## In use, but not resold

### PostHog — MIT except `ee/`
`PostHog/posthog` (41.2k★, GitHub reports NOASSERTION)

Used as **PostHog Cloud** (a hosted third-party service), not embedded or distributed. We never copy code from `ee/`, never self-host, never white-label. See ADR-012.

---

## Explicitly excluded

| Repo | Licence | Why excluded |
|---|---|---|
| `jez500/pricebuddy` | GPL-3.0 | Copyleft; SaaS distribution triggers source obligations |
| `Open-Dev-Society/OpenStock` | AGPL-3.0 | Network copyleft |
| `firecrawl/firecrawl` | AGPL-3.0 | Network copyleft |
| `plausible/analytics` | AGPL-3.0 | Network copyleft |
| `clucraft/PriceGhost` | none | All rights reserved |
| `techwithtim/Price-Tracking-Web-Scraper` | none | All rights reserved |
| `Cybrarist/Discount-Bandit` | none | All rights reserved |
| `adrianhajdin/pricewise` | none | All rights reserved |

---

## Process

1. Before adding any dependency, check its LICENSE in the repo root — not the README badge.
2. If AGPL/GPL and it touches the product, stop and find an alternative.
3. If no LICENSE file, treat as proprietary.
4. Add the entry here **in the same commit** that adds the dependency.
5. Keep this list in the repo root build so it ships with any distributed artefact.

## Review cadence

Reviewed at every phase gate, and immediately if an upstream licence changes. `every-app/open-seo` and `dgtlmoon/changedetection.io` are the two to watch — a licence change there changes our business.
