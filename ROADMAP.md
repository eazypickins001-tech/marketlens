# Roadmap

Weeks are relative to Phase 0 start. **No phase starts until the previous phase's exit criteria are met.**

**Strategic rules**
- Africa first, global-ready from day 1 (multi-currency, timezone-safe, no hardcoded locale).
- One product: **the brief**. Two modules behind it, sold together by default.
- **Facts → Rules → Narrative** (ADR-010). The LLM never computes a number.
- **Matching ships in v1** (ADR-011). It is the moat, not a later feature.

---

## Phase 0 - Decisions and access (Week 0–1)

**Scope**
- Serper account (2,500 free credits). Bright Data only if it needs no card.
- Hosting per ADR-015: Rank on **Cloudflare Workers free**, Watch in **local Docker**, no VPS yet. **Never** 178.18.246.145.
- Run changedetection.io and open-seo locally via Docker Compose; deploy Rank to the Cloudflare free plan.
- Write the ICP list (10 named businesses) and the test corpus (5 public storefronts).
- PostHog Cloud project created, with the privacy config from `docs/ANALYTICS.md`.

**Exit criteria**
- `docker compose up` serves both engines locally.
- Secrets in `.env`, never committed; `.env.example` present.
- ADR-001 … ADR-013 accepted.
- `docs/ICP-LIST.md` and `docs/TEST-CORPUS.md` filled.
- `docs/THIRD-PARTY-NOTICES.md` covers every dependency currently in the build.

---

## Phase 1 - The brief (Week 2–8, **5–7 weeks**)

This is the big one. Deliberately.

**Scope**
1. **Facts schema** - `price_history`, `serp_position`, `matches`, `findings`.
2. **Rules engine** - versioned, unit-tested, no LLM. Emits structured findings.
3. **Narrative layer** - LLM constrained to findings; number-validator; template fallback.
4. **Matching** - tiers 1–3 from `docs/MATCHING.md` plus the confirm UI. Tier 4 never alerts.
5. **Import** - CSV and Shopify export → normalise → match → confirm.
6. **Watch** - changedetection.io as the fetch/extract/diff engine, webhook into our findings.
7. **Rank** - open-seo rank checks on Serper, normalised into the same findings table.
8. **The brief** - one email + one web view, combining both modules.

**Exit criteria**
- Matcher precision ≥ 95% on auto-accepted pairs across the 5-store test corpus, and **0 alerts on unconfirmed matches**.
- 2 weeks of unattended data on a real storefront: no manual step, no silent failure.
- The brief is readable by a shop owner in under 3 minutes.
- Cost per tenant per month measured and recorded.
- Validator rejection rate measured (this is the health metric of the AI layer).

**Explicitly not in this phase:** billing, self-serve signup, tier-4 fuzzy matching, variants, public API import, agency tier.

---

## Phase 2 - Real stores, real replies (Week 9–11)

**Scope**
- 5 storefronts onboarded by hand. Weekly briefs sent personally.
- Instrument opens, clicks, replies, and the one-question survey.

**Exit criteria**
- ≥ 3 stores reading the brief weekly by choice.
- ≥ 1 states a price they would pay, with a number.
- Every "no" documented verbatim.
- Support minutes/week per tenant measured.

---

## Phase 3 - First 10 paying (Week 12–16)

**Scope**
- **No paying customer on the free plan:** move Rank to Workers Paid ($5/mo) and stand up the Contabo box for always-on Watch.
- Self-serve signup, Stripe + one local rail, coupon engine (`docs/GROWTH-PLANS.md`).
- Multi-tenant isolation on Postgres.
- PostHog wired per `docs/ANALYTICS.md`.

**Exit criteria**
- 10 paying tenants **at list price** (discounted MRR reported separately).
- List-price MRR ≥ $190.
- Monthly churn < 10%.
- Infra + data COGS < 20% of revenue.
- Support < 2 hours per tenant per month.

---

## Phase 4 - Matching depth and Watch breadth (Week 17–22)

**Scope**
- Tier-4 suggestions with LLM tie-break, still human-confirmed.
- Variants (size/colour/pack), pack-size normalisation.
- Multi-source per competitor: price-page + feed + sitemap.
- Re-match queue when a competitor restructures their site.

**Exit criteria**
- ≥ 5 of 10 tenants import a catalogue of 50+ SKUs successfully.
- Scrape success rate > 95%. Failures alert the admin, never the customer.
- 90 days of uninterrupted price history.

---

## Phase 5 - 50 tenants (Week 23+)

**Trigger:** 50 tenants or $2,000 list-price MRR, whichever comes first.

**Scope**
- Second box or split workers when RAM > 80% sustained.
- Agency/reseller tier. Umami only if agencies actually ask for white-label analytics.
- Second African region, then first non-African market.

**Exit criteria**
- 50 tenants, churn < 8%, COGS < 15%.
- No unplanned outage > 1 hour in 60 days.
