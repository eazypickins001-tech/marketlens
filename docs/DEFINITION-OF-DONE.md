# Definition of Done

Two levels: **per feature**, and **per phase**. A phase is done when its exit criteria are met with a real customer - not when the code exists.

---

## Definition of Done - any feature

A feature is done only when **all** of these are true:

1. **A real tenant or the test corpus exercises it.** Not a fixture.
2. **It has a test** that fails if the feature breaks.
3. **No manual step.** If a human must run something weekly, it is not done.
4. **Failures are visible.** The system tells us; the customer doesn't.
5. **Cost is measured** per tenant per month.
6. **Rollback exists** without a redeploy.
7. **Documented in one paragraph** in `docs/` - what it does, what it costs, what breaks it.
8. **Licence obligation recorded** in `docs/THIRD-PARTY-NOTICES.md` if a new dependency was added.

---

## Definition of Done - matching (the moat)

Matching is a product surface, not a helper function. Done means:

1. **No alert ever fires on an unconfirmed match.** Not once.
2. **Ambiguity is a task, not a guess** - every pair in 0.60–0.90 confidence appears in the confirm queue.
3. **Precision measured on the corpus:** ≥ 95% on auto-accepted pairs, 0 false alerts on confirmed pairs.
4. **Every confirm/reject is persisted** and fed back into the matcher score.
5. **A re-match path exists** for when a competitor restructures their site.
6. **Tier 4 is visibly unmatched** to the user, with a reason.

---

## Definition of Done - the AI layer

1. **The LLM computes nothing.** All numbers arrive from the findings table.
2. **Validator runs on every response** - output numbers must exist in input.
3. **Validator rejection rate is instrumented** in PostHog.
4. **Template fallback exists** and is used automatically when validation fails twice.
5. **No findings → no LLM call** (asserted in a test).
6. **Prompt and model version are stored** with every generated brief.

---

## Definition of Done - analytics

1. **No SKU, price, URL or customer identifier** is sent to PostHog.
2. **Session replay is disabled** on catalogue, price and brief screens.
3. **Entitlements are never gated on a feature flag** - those live in Postgres.
4. **Every event is in the schema** in `docs/ANALYTICS.md`. Undocumented events are a defect.

---

## Definition of Done - per phase

| Phase | Done when |
|---|---|
| 0 | Both engines run locally; ADRs accepted; ICP list + test corpus filled; notices file current |
| 1 | `npm run precision` green: matcher >=95% precision on 100+ labelled real pairs, 0 unconfirmed alerts; 2 weeks unattended; brief readable in <3 min; cost/tenant known |
| 2 | ≥3 stores reading weekly by choice; ≥1 names a price; all "no"s documented |
| 3 | 10 paying **at list price**; list-price MRR ≥ $190; churn <10%; COGS <20%; support <2h/tenant/month |
| 4 | ≥5 tenants import 50+ SKUs; scrape success >95%; 90 days price history |
| 5 | 50 tenants; churn <8%; COGS <15%; no outage >1h in 60 days |

---

## Non-goals

Out of scope until Phase 5 completes, and probably forever:

- WhatsApp anything (sales desk, messaging, Cloud API, Twilio)
- Invoicing / "Get Paid"
- Receipt OCR / "Books"
- Booking
- Back Office ERP
- Laravel / Filament apps
- Kubernetes
- A native mobile app
- A second SEO brand
- Customer-facing white-label analytics (Umami stays a Phase 5 option)

Adding any of these is a re-plan, not a feature request.

---

## Kill criteria

Written down now so the decision is not emotional later:

1. **Fewer than 3 active stores by Week 11.** The demand assumption is wrong.
2. **Fewer than 10 paying by Week 16.** Willingness to pay is wrong.
3. **Matcher precision below 90% after two iterations.** The moat cannot be built at this scope.
4. **Support above 4 hours per tenant per month.** It's a service, priced as software.
5. **COGS above 35% of revenue for two consecutive months.** Unit economics fail at this price.
6. **A tenant churns to a free changedetection.io instance.** The bundle isn't worth anything.

One trigger → written review. Two at once → stop.

---

## The single "done" for the whole project (v1)

> **10 paying e-commerce businesses at list price, ≥ $190 MRR, < 10% monthly churn, ≤ 20% COGS, matcher precision ≥ 95%, and one tenant who renewed without being asked.**

Everything else is a milestone.
