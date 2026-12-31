# MarketLens

**Competitive intelligence for e-commerce: what your market ranks for, what it charges, and what changed this week.**

The affordable alternative to Semrush, plus competitor price tracking, built for African businesses.

Two products, one account, one fact store. Part of the Ajira suite.

| Product | Surface | State |
|---|---|---|
| **SEO** | `seo.getajira.online` | Live: keyword research, rank tracking, backlinks, site audit, AI visibility, Fix Queue |
| **Price Watch** | `marketlens.getajira.online` | Live |
| **Bundle** | one login, both | Partial: shared tenancy, strategy memo not built |

---

## Outreach layer (December 2026)

The marketing and outreach layer lives on the Contabo server and uses the shared prospect pool.

- **Offer:** free one-page visibility snapshot, then 14-day trial for both products, then PriceLens from $19/mo, RankLens from $29/mo, bundle from $39/mo, optional done-for-you setup.
- **ICP:** English-speaking African online stores in Nigeria, Kenya, and Rwanda with a visible catalogue and real competitors. RankLens secondary angle: local service and marketing businesses.
- **Free proof:** Google Maps position for one category + city, plus homepage title, meta description, H1, canonical, and mobile viewport checks. Public data only, no invented numbers.
- **Email:** automated 3-touch sequence at 10/day, 09:00-11:00 UTC Monday to Friday, starting Jan 5 2027. Sender is the existing DominixAI mailbox. CTA offers WhatsApp +234 814 143 5533.
- **WhatsApp:** manual click-to-chat list only for launch. Public business numbers, personalized message, opt-out line. No bulk API sending and no Vapi calls for African numbers.
- **Server paths:** pool `/opt/prospecting/prospects.db`, agent `/opt/marketlens/outreach/agent`, console `https://outreach.marketlens.dominixai.com`, WhatsApp CSV `/opt/marketlens/outreach/whatsapp_queue.csv`.
- **Limitations:** no real outbound until the operator approves dry-run counts and message samples. WhatsApp API is not enabled. Sites without a public email stay in the WhatsApp/manual queue. Rank checks use DataForSEO; audits and Fix Queue do not.
- **License:** RankLens is a fork of OpenSEO (MIT). The outreach scripts are internal DominixAI tooling.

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
| Plans, trial, Stripe + Paystack rails | Built; Stripe live and test, Paystack test and live plans, bank transfer |
| Onboarding (CSV + competitors to queue) | Built |
| **SEO product** | **Live, including Fix Queue with GitHub pull requests** |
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
