# Decisions (ADRs)

Each decision is dated, stated once, and not re-argued unless the stated trigger fires.

---

## ADR-001 — Brand: Ajira umbrella, `marketlens.ajira.online`
**Status:** accepted
Product sits under Ajira. Marketing site and app share the subdomain. Avoids naming a second brand before one has revenue.

## ADR-002 — Build on `every-app/open-seo` (MIT) rather than from scratch
**Status:** accepted, with caveat
**Why:** it already ships keyword research, rank tracking, backlinks, site audit, AI visibility, MCP server, multi-tenant auth and a Docker self-host path. Rebuilding is months for zero differentiation.
**Caveat:** 29.1k stars / 4,132 forks / MIT / upstream hosts it at $10/mo. The code is not a moat and must never be treated as one.
**Revisit if:** upstream relicenses, or adds price monitoring (the differentiation collapses and we compete on service only).

## ADR-003 — One product first: Rank. Watch is Phase 4.
**Status:** accepted
**Why:** two half-products is the failure mode we already identified. See kill criteria.
**Revisit if:** Phase 3 hits 10 paying tenants.

## ADR-004 — Data: DataForSEO primary; Serper/Bright Data for rank checks only
**Status:** accepted
**Why:** DataForSEO is $0.60/1k on the standard queue and already integrated. Serper ($1/1k) and Bright Data (5,000 free SERP/mo) return SERP only — no keyword volume, no backlinks, no audits.
**Practical:** prototype rank checking on free credits; buy the $50 DataForSEO deposit only when a paying tenant needs keyword research.
**Revisit if:** DataForSEO raises prices or a provider offers keyword + backlink data under $0.60/1k.

## ADR-005 — Hosting: Docker + Postgres on a dedicated small VPS. Not Vercel.
**Status:** accepted
**Why:**
- OpenSEO is a Cloudflare Workers app (wrangler, D1, Durable Objects, 5-minute cron). **Vercel would require a rewrite.**
- It ships `compose.yaml`, so Docker + Postgres is the supported self-host path and matches our own skills.
- A dedicated box keeps us off 178.18.246.145, which serves FleetOps for a live customer.
**Cost:** ~$7/mo.
**Revisit if:** Cloudflare free/paid becomes cheaper at 50 tenants, or Postgres becomes the bottleneck.

## ADR-006 — Explicit non-goals for v1
**Status:** accepted
No WhatsApp, invoicing, OCR, booking, ERP, Laravel, Kubernetes, native mobile. Adding any is a re-plan.

## ADR-007 — Phases gate on exit criteria, not on code existing
**Status:** accepted
See `DEFINITION-OF-DONE.md`. A phase that "works on my machine" is not done.

## ADR-008 — Payments: Stripe first, local method later
**Status:** accepted
**Why:** Stripe is already available. Card penetration among the ICP is low but non-zero, and the setup fee can be collected by bank transfer for the first 10 customers.
**Open risk:** MoMo-style rail is what the market expects; see ANALYSIS risk 3.

---

## Open questions (must be answered before Phase 1)

1. Which VPS: new Contabo Cloud VPS 10 (~$7) or reuse 84.247.129.45? Need `free -h` / `df -h` first.
2. Do Bright Data and Serper permit reselling derived rank data to end customers? Read their ToS — this is a legal question, not a technical one.
3. Which 10 named businesses, and who is the person we email?
4. Does the app's existing DataForSEO adapter allow a provider swap at the rank-check layer, or is it coupled? Read `src/` before designing anything.
5. Rename `open-seo` to `marketlens` inside the app, or keep upstream naming to preserve merge-ability with upstream?

---

## Verified facts used above (as of 2026-11-28)

- `every-app/open-seo`: MIT, 29,134 stars, 4,132 forks, upstream hosted $10/mo.
- OpenSEO stack: Vite + wrangler, Drizzle, D1 default, Postgres via Hyperdrive, R2, KV, Durable Objects, Workflows, cron `*/5 * * * *`.
- Our fork `eazypickins001-tech/open-seo` is 1:1 with upstream (pushed 2026-11-23).
- DataForSEO $0.60/1k standard queue, $50 minimum deposit.
- Serper $1.00/1k, 2,500 free credits, no card.
- Bright Data SERP $1.50/1k, 5,000 free/month.
- Vercel Hobby is non-commercial (ToS §4); Pro is $20/mo; Hobby cron is daily-only.
