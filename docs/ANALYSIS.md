# Analysis

Numbers marked **(verify)** are estimates or unverified list prices. Confirm before using them in a pricing or go/no-go decision.

---

## 1. Market approach

**Africa first, global-ready.** The beachhead is not a TAM slide - it is 50 named businesses in one or two cities, then 10 paying. Bottom-up:

| Step | Target |
|---|---|
| Named businesses with a site and a catalogue | 50 |
| Willing to hand over a catalogue or a domain | 15 |
| Reading the brief weekly | 5 |
| Paying | 3 to 10 |

Two entry points, because the buyers differ:

- **SEO** for businesses that know they do not rank and cannot afford Semrush at around $140/month.
- **Price Watch** for businesses that know what competitors charge and cannot watch it by hand.

Global expansion happens after Phase G. Do not spend a day on TAM math before 10 people pay.

**Why Africa first is defensible now and global was not:** the software is a commodity (see section 3). In Africa you can be present, sell in person, and accept local payment rails. Globally you would be a worse-priced Prisync with no feedback loop.

**What we must still absorb:** willingness to pay is lower than Western, and mobile money is expected. List prices stay fixed ($29 SEO, $19 Price Watch, $39 bundle, and up) and we bridge with time-boxed coupons (docs/GROWTH-PLANS.md), not price cuts.

---

## 2. Competitors

| Player | Price | What they miss for our buyer |
|---|---|---|
| Semrush / Ahrefs | $130–$500/mo **(verify)** | Priced for agencies. Nobody in a 10-person shop reads it |
| openseo.so | $10/mo hosted; free self-host (MIT) | No price data, no local support, generic |
| Prisync / Price2Spy | $50–$300/mo **(verify)** | Built for large catalogues; onboarding is a project |
| changedetection.io | free self-host (Apache-2.0) | No matching, no narrative, no ranking. It's a tool, not a product |
| A virtual assistant | $100–$300/mo | Actually our most common alternative, and our best lead source |

The genuine competitor is **"I'll just check their site myself"** and a VA. The product must beat a person's Tuesday morning, not Semrush.

---

## 3. Moat - the uncomfortable part

| Asset | Defensible? | Why |
|---|---|---|
| The code | **No** | MIT + Apache-2.0. 4,132 forks of OpenSEO alone |
| Price/traffic history | **Partly** | Compounds; leaving loses the timeline |
| **Confirmed match graph** | **Yes** | Every confirm/reject is proprietary, grows with use, and is not in any fork |
| The bundle in one brief | Partly | Copyable, but takes work |
| Payment rails + presence | **Yes** (until global) | A US competitor will not integrate MoMo |

The match graph is the only compounding asset. Every product decision should feed it.

---

## 4. Licence traps (why "use an existing price tracker" fails)

Research on 2026-11-28. The purpose-built price trackers are mostly unusable commercially.

| Repo | Stars | Licence | Usable? |
|---|---|---|---|
| `dgtlmoon/changedetection.io` | 36.1k | **Apache-2.0** | ✅ Yes - our Watch base |
| `apify/crawlee` | 26.6k | Apache-2.0 | ✅ Yes - fetch/anti-bot escalation |
| `scrapinghub/price-parser` | 352 | BSD-3 | ✅ Yes - price extraction |
| `huginn/huginn` | 50.6k | MIT | ⚠️ Yes but Ruby/dated |
| `clucraft/PriceGhost` | 1,170 | **none** | ❌ All rights reserved |
| `techwithtim/Price-Tracking-Web-Scraper` | 1,292 | **none** | ❌ |
| `Cybrarist/Discount-Bandit` | 766 | **none** | ❌ |
| `adrianhajdin/pricewise` | 634 | **none** | ❌ |
| `jez500/pricebuddy` | 1,542 | **GPL-3.0** | ❌ Copyleft forces disclosure |
| `Open-Dev-Society/OpenStock` | 22.3k | **AGPL-3.0** | ❌ Network copyleft |
| `firecrawl/firecrawl` | 211k | **AGPL-3.0** | ❌ |
| `PostHog/posthog` | 41.2k | MIT **except `ee/`** | ⚠️ Internal use only, never resold |

**Rule: no licence means no rights.** A repo with no LICENSE file is not free to use.

---

## 5. Unit economics

Assumptions: 50 SKUs matched, 20 keywords, weekly brief, one tenant.

| Cost line | Per tenant / month | Notes |
|---|---|---|
| VPS share | $0.70 | $7 ÷ 10 tenants |
| Watch fetches (50 URLs, daily) | ~$0.00 | changedetection.io + our bandwidth |
| Rank data | $0.36–$0.60 | DataForSEO $0.60/1k or Serper $1/1k |
| LLM narration | $0.30–$1.00 | Only when findings exist |
| Email / storage | ~$0 | Resend / R2 free tiers |
| Analytics | $0 | PostHog free tier |
| **Total COGS** | **~$1.50–$2.50** | |
| **At $19** | **~87–92% gross margin** | |

**Support is the real cost.** One hour at $20/hour exceeds the $19 subscription. The operating constraint is **≤ 15 minutes per tenant per month** at the $19 tier. That constraint, not compute, decides whether the business works.

**Ignore the "26% margin at $39" figure** that has circulated: it implies ~$29 of COGS. Unless it counts founder time at market rate or 500+ keywords per tenant, it does not apply to this architecture. If it *does* count support time, the conclusion is "you cannot hand-hold at $39" - a self-serve design problem, not a pricing one.

---

## 6. Analytics stack decision

**PostHog Cloud free tier - internal only.** Roughly 1M events/mo, ~5,000 replays, flags, surveys, LLM observability at $0 **(verify current limits)**.

Hard rules (`docs/ANALYTICS.md`):
- Never send SKU, price, competitor URL, or customer identifier.
- Session replay **disabled** on catalogue/price/brief screens - a replay would record a third party's scraped commercial data.
- Feature flags never gate entitlements. PostHog being down must not lock a paying customer out.
- **Never self-host PostHog** - ClickHouse + Kafka + Redis + 8–16 GB RAM. It would not fit our box.

**Umami (MIT, 40.4k★)** is the safe white-label option if agencies ever ask. Plausible is AGPL-3.0 - avoid. Neither is a v1 need.

---

## 7. Top risks

| # | Risk | Impact | Mitigation | Cost |
|---|---|---|---|---|
| 1 | Matching precision below trust threshold | **Fatal** - false alerts destroy the product | Tiered deterministic matching, confirm-before-alert, ≥95% precision gate | time |
| 2 | Upstream adds price monitoring / local competes | High | Compete on match graph + rails + presence | $0 |
| 3 | Scraped-data legality (Google ToS, local data law) | High | Compliant provider posture, no resale of raw SERP, retain provenance | $0–$1.50/1k |
| 4 | Payment collection (mobile money expectation) | High | Stripe + one local rail + coupons work offline; manual invoicing for first 10 | small |
| 5 | FX volatility (NGN, etc.) and card failure rates | Medium | Price in USD-equivalent, settle per rail, review monthly | $0 |
| 6 | Single VPS failure | Medium | Daily off-box Postgres dump to R2; 15-minute restore runbook | $0 |
| 7 | Support creep | High | Self-serve onboarding; the brief must answer without a call | time |
| 8 | Building Watch/ERP/WhatsApp before Rank pays | Fatal | Kill criteria in `DEFINITION-OF-DONE.md` | $0 |
| 9 | PostHog data residency objection | Low (accepted) | Anonymised events only; documented policy | $0 |

---

## 8. The one assumption that must be true

> **An e-commerce owner will hand over a catalogue, confirm a few matches once, and pay monthly for a weekly brief they could theoretically assemble themselves.**

Phase 1 and 2 exist to test that. If they won't hand over a catalogue, the matching moat cannot exist and the product is a URL monitor - which is free.

---

## 9. Verdict

- As a **global generic SEO+price SaaS**: no. Commodity code, established incumbents, no distribution.
- As an **Africa-first Semrush alternative plus price tracking, sold separately and bundled**: plausibly yes, for one reason. Semrush Pro is around $140/month and prices in USD. An SMB in Kigali cannot enter that funnel at all. A $29 entry that bills in local currency is not a worse Semrush, it is a different buyer.
- **What is not a moat:** the OpenSEO code. MIT, 4,132 forks, upstream hosts it at $10/month. If we sell only fork features, we lose to a link.
- **What is a moat:** the confirmed match graph on the price side, the accumulated price history, and the strategy layer that reads both datasets. Nobody can fork the third one, because it depends on our facts.
- **The two constraints that decide this:**
  1. **DataForSEO spend.** Keyword volume and backlinks are the SEO product's cost of goods. Without per-plan caps, a heavy tenant can erase the margin on a $29 plan. It is the first number to measure after Phase A.
  2. **Whether you will sell.** Nothing above fixes distribution. The first five customers come from you, in person, not from the product.
- **The weakest link is not infrastructure.** It is matching precision and sales effort. Both are measurable now: `npm run precision` for the first, Phase F for the second.
