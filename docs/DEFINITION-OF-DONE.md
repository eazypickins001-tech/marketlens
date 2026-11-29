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
| A - SEO deployed | A real domain tracks 20 keywords for 7 days unattended; keyword research and one site audit complete; cost per tenant measured |
| B - One account | One sign-in reaches both products with the same tenant; no second password in the normal path |
| C - One fact store | Both datasets readable for one tenant through one query path; 7 days of positions backfilled after a cold start |
| D - Strategy layer | 0 unsupported numbers in 50 consecutive memos; every sentence cites an opportunity id; rejection rate instrumented |
| E - Packaging | SEO, Price Watch and Bundle all purchasable; limits enforced at onboarding and at run time |
| F - Design partners | 3 businesses using it weekly by choice; 1 names a price; every "no" documented |
| G - Paying | 10 paying at list price, list-price MRR >= $290, churn < 10%, COGS < 20%, support < 2h/tenant/month |

---

## Definition of Done - the strategy layer

1. **Input is opportunity objects only.** No raw pages, no free text.
2. **Every sentence cites an opportunity id** that exists in the input.
3. **The number validator runs on every generation.** Unsupported figures are rejected, regenerated once, then replaced by a template.
4. **Rejection rate is instrumented** in PostHog.
5. **No opportunities means no model call**, and an explicit "nothing to advise this week".
6. **A customer can trace each recommendation** to the price gap or the rank gap that caused it.

---

## Non-goals

Out of scope until Phase G completes, and probably forever:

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

1. **Fewer than 3 active businesses by Phase F.** The demand assumption is wrong.
2. **Fewer than 10 paying by Phase G.** Willingness to pay is wrong.
3. **Matcher precision below 90% after two iterations.** The price moat cannot be built at this scope.
4. **Support above 4 hours per tenant per month.** It is a service, priced as software.
5. **COGS above 35% of revenue for two months, or above 45% on the SEO plan alone.** DataForSEO spend eats the margin.
6. **A tenant churns to a free changedetection.io instance, or to upstream OpenSEO at $10/month.** The bundle is not worth anything.
7. **Strategy memo rejection rate above 10% for a month, or one customer reports an invented number.** The AI layer is no longer trustworthy.

One trigger means a written review. Two at once means stop.

---

## The single "done" for the whole project (v1)

> **10 paying accounts at list price across both products, at least 3 on the bundle, list-price MRR of at least $290, churn under 10%, COGS under 20%, matcher precision at least 95%, and one strategy memo that changed a decision the customer can name.**

Everything else is a milestone.
