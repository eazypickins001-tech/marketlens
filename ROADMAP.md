# Roadmap

Weeks are relative to Phase 0 start. No phase starts until the previous phase's exit criteria are met — the point of this document is to stop us from skipping ahead.

**Strategic rule:** ship **Rank** only. Watch is Phase 4, and only if Rank earns it.

---

## Phase 0 — Decisions and access (Week 0–1)

**Scope**
- Sign up Serper (2,500 free credits, no card). Bright Data (5,000 SERP/mo free) only if it accepts signup without a card or KYC.
- Decide hosting: Docker + Postgres on a Contabo VPS (recommended) vs Cloudflare Workers. See ADR-005.
- Provision the box (or pick which existing VPS — do **not** reuse 178.18.246.145, it runs FleetOps for a live customer).
- Get OpenSEO running locally via Docker Compose.
- Write the ICP and list **10 named target businesses**.

**Exit criteria (Done when)**
- `docker compose up` serves OpenSEO locally with a working DataForSEO or Serper key.
- Secrets live in `.env`, never in git. `.env.example` committed.
- ADRs 001–006 accepted.
- 10 named businesses in `docs/ICP-LIST.md`, each with URL, market, and the reason they'd care.

---

## Phase 1 — Prototype: Rank only (Week 1–3)

**Scope**
- One real domain from the ICP list, 20 real keywords.
- Daily rank check against Serper/Bright Data, 3 days of stored history minimum.
- One screen: position today, position last week, competitor positions.
- One weekly email digest (Resend free tier).

**Exit criteria**
- 3 consecutive days of data with zero manual steps.
- A non-technical person can read the digest and state their position without asking a question.
- Cost measured: $/check, $/tenant/month.

**Explicitly not in this phase:** Watch, alerting, billing, multi-tenant signup.

---

## Phase 2 — Design partners (Week 4–8)

**Scope**
- 3 businesses from the ICP list, onboarded by hand, free.
- Weekly digest sent to each, personally.
- Instrument: do they open it, click it, reply to it?

**Exit criteria**
- 3 businesses using it weekly **by choice**.
- At least 1 says explicitly they would pay, and names the number.
- Every "no" has a written reason.
- Support load measured in minutes/week per tenant.

**Kill check (see DEFINITION-OF-DONE):** fewer than 3 active design partners by Week 8 → stop and re-scope.

---

## Phase 3 — First 10 paying (Week 9–16)

**Scope**
- Self-serve signup, billing (Stripe + local option), onboarding flow.
- Multi-tenant isolation on Postgres.
- The digest becomes the product, not a demo.

**Exit criteria**
- 10 paying tenants.
- MRR ≥ $190.
- Monthly churn < 10%.
- Infra + data COGS < 20% of MRR.
- Support < 2 hours per tenant per month.

---

## Phase 4 — Add Watch (Week 17–24)

**Scope**
- Competitor price pages: monitor, diff, alert.
- Price history table with 90 days retained.
- Bundled into the existing plan as an upgrade, not a second product to sell.

**Exit criteria**
- ≥ 5 of 10 tenants activate Watch.
- At least 1 pays for the higher tier.
- Scrape success rate > 95%. Failures alert the admin, not the customer.

---

## Phase 5 — 50 tenants (Week 25+)

**Trigger:** 50 tenants or $2,000 MRR, whichever comes first.

**Scope**
- Move off single-box if RAM > 80% sustained.
- Add a second data provider for redundancy.
- Consider agency/reseller plan.

**Exit criteria**
- 50 tenants, churn < 8%, COGS < 15% of MRR.
- Zero unplanned downtime > 1 hour in the trailing 60 days.
