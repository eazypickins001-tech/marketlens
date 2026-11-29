# MarketLens

**Competitive intelligence for e-commerce: what your market ranks for, what it charges, and what changed this week.**

The affordable alternative to Semrush, plus competitor price tracking, built for African businesses.

Two products, one account, one fact store. Part of the Ajira suite.

| Product | Surface | State |
|---|---|---|
| **SEO** | `seo.getajira.online` | Not deployed. Blocked on DataForSEO funding |
| **Price Watch** | `marketlens.getajira.online` | Live |
| **Bundle** | one login, both | Partial: shared tenancy, strategy memo not built |

---

## The rule that does not bend

```
FACTS      price_history, matches, serp_position, keyword_metrics,
           backlinks, audit_issues          (stored, replayable)
   down
RULES      PRICE_*, RANK_*, AUDIT_*, OPPORTUNITY_*, RISK_*
           (deterministic, versioned, unit-tested)
   down
NARRATION  "what changed"                   (built)
   down
STRATEGY   "what to do about it"            (not built)
```

**The LLM never computes a number.** Every figure it writes must already exist in the input; a validator rejects anything else and falls back to a deterministic template. No findings means no model call. See ADR-010 and ADR-028.

---

## What actually works today

| Layer | State |
|---|---|
| Price extraction (meta, JSON-LD, text, `RF` currency) | Built |
| Deterministic matching, tiers 1-3, collision guard | Built, 95% precision gate |
| Human confirm queue (approve, reject, link, ignore) | Built, persisted |
| Rule engine (11 rules) | Built |
| Narrative with number validator | Built |
| HTML brief + plain-text email | Built |
| Weekly, per-tenant scheduled run | Built |
| Multi-tenant login (magic link) | Built |
| Plans, trial, Stripe + Paystack rails | Built, not live (no keys) |
| Onboarding (CSV + competitors to queue) | Built |
| **SEO product** | **Not deployed** |
| **Strategy layer** | **Not built** |

---

## Repo layout

| Path | What |
|---|---|
| `src/core` | normalise, price, extract, matching, rules, narrative, links |
| `src/providers` | Serper, DataForSEO, Chrome over CDP |
| `src/store` | JSON and Postgres behind one interface |
| `src/brief.ts` | one tenant: fetch, match, rules, narrate, render, email |
| `src/weekly.ts` | every tenant, on a timer |
| `src/confirm.ts` | the confirm queue CLI |
| `src/precision-cli.ts` | matcher precision gate |
| `web/` | Next.js portal: login, dashboard, confirm, onboarding, billing |
| `db/` | schema |
| `deploy/` | Docker, systemd, Traefik |

---

## Commands

```bash
npm install
npm test                 # root: matching, rules, narrative, store, mail
npm run precision        # 95% gate; fails the run if auto-accept precision drops
npm run brief            # one tenant, end to end
npm run weekly           # every tenant, and emails each owner
npm run confirm list     # the queue, then approve / reject / link / ignore

cd web
npm install
npm run dev              # http://localhost:3100
npm test                 # session, plans, stripe, paystack, pipeline
npm run build
```

Configuration: root `.env` (see `.env.example`), portal `web/.env.local` (see `web/.env.example`).

---

## Documents

| Doc | Purpose |
|---|---|
| [ROADMAP.md](ROADMAP.md) | Two products, phases A to G |
| [docs/DECISIONS.md](docs/DECISIONS.md) | ADR-001 to ADR-030 |
| [docs/DEFINITION-OF-DONE.md](docs/DEFINITION-OF-DONE.md) | What done means, and kill criteria |
| [docs/ANALYSIS.md](docs/ANALYSIS.md) | Market, moat, unit economics, risks |
| [docs/MARKETING.md](docs/MARKETING.md) | Positioning, pricing, channels |
| [docs/MATCHING.md](docs/MATCHING.md) | Tiers, confirm flow, feedback loop |
| [docs/ANALYTICS.md](docs/ANALYTICS.md) | PostHog rules and event schema |
| [docs/GROWTH-PLANS.md](docs/GROWTH-PLANS.md) | Coupons and MRR reporting |
| [docs/DEV-SETUP.md](docs/DEV-SETUP.md) | Node, Docker, keys |
| [docs/THIRD-PARTY-NOTICES.md](docs/THIRD-PARTY-NOTICES.md) | Licence obligations |
| [docs/TEST-CORPUS.md](docs/TEST-CORPUS.md) | Probe results and the labelled corpus plan |

---

## Out of scope

Invoicing, receipt OCR, booking, ERP, Laravel apps, Kubernetes, a native mobile app, a second SEO brand.
