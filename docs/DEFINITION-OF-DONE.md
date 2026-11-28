# Definition of Done

Two levels: **per feature**, and **per phase**. A phase is not done because the code exists — it is done when its exit criteria are met with a real customer.

---

## Definition of Done — any feature

A feature is done only when **all** of these are true:

1. **A real tenant uses it.** Demonstrated on a real domain, not a fixture.
2. **It has a test** that fails if the feature breaks.
3. **No manual step.** If a human has to run something weekly, it is not done.
4. **Failures are visible.** The system tells us it broke; we don't find out from the customer.
5. **Cost is measured.** We know what it costs per tenant per month.
6. **Rollback exists.** We can turn it off without a redeploy.
7. **Documented in one paragraph** in `docs/` — what it does, what it costs, what breaks it.

---

## Definition of Done — per phase

| Phase | Done when |
|---|---|
| 0 | Local stack runs; ADRs accepted; 10 named prospects |
| 1 | 3 days unattended data; a non-technical reader understands the digest; cost/tenant known |
| 2 | 3 active design partners; ≥1 would pay with a number; every "no" documented |
| 3 | 10 paying; MRR ≥ $190; churn < 10%; COGS < 20% of MRR; support < 2h/tenant/month |
| 4 | ≥5 of 10 activate Watch; >95% scrape success; 90 days price history |
| 5 | 50 tenants; churn < 8%; COGS < 15%; no unplanned outage > 1h in 60 days |

---

## Non-goals

These are **out of scope until Phase 5 completes**, and probably forever:

- WhatsApp anything (sales desk, messaging, Cloud API, Twilio)
- Invoicing / "Get Paid"
- Receipt OCR / "Books"
- Booking
- Back Office ERP
- Laravel / Filament apps
- Kubernetes
- A native mobile app
- A second SEO product line

Adding any of these is a re-plan, not a feature request.

---

## Kill criteria

Written down now so the decision is not made emotionally later.

Stop, or re-scope to one product, if:

1. **Fewer than 3 active design partners by Week 8.** The demand assumption is wrong.
2. **Fewer than 10 paying by Week 16.** The willingness-to-pay assumption is wrong.
3. **Support above 4 hours per tenant per month.** The product is a service, and it is not priced like one.
4. **COGS above 35% of MRR for two consecutive months.** The unit economics do not work at this price.
5. **A tenant churns explicitly to openseo.so or a free self-host.** The differentiation is not real.

Hitting any one triggers a written review; hitting two at once triggers a stop.

---

## The single "done" for the whole project (v1)

> **10 paying SMBs, ≥ $190 MRR, < 10% monthly churn, ≤ 20% COGS, and a tenant who renewed without being asked.**

Everything else is a milestone, not the finish line.
