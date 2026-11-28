# MarketLens

**Competitive intelligence for e-commerce: what your market ranks for, what it charges, and what changed this week.**

Part of the Ajira suite. Africa-first, global-ready.

- **Site (planned):** https://marketlens.ajira.online
- **Status:** Phase 0 â€” decisions and access. **No product code written yet.**
- **Repo:** private

---

## The product

One weekly brief. Two modules behind it.

1. **Watch** â€” what competitors charge, when it changed, and what it means.
2. **Rank** â€” where you rank for the keywords that make money, and who overtook you.

Sell either module. Market the pair. One buyer, one email.

---

## Non-negotiable architecture rule: Facts â†’ Rules â†’ Narrative

The LLM is **never allowed to compute a number.**

```
FACTS      price_history, serp_position, matches     deterministic, stored, replayable
   â†“
RULES      PRICE_DROP>5%, COMPETITOR_OVERTAKES_USâ€¦   deterministic, versioned, tested
   â†“
NARRATIVE  prose that must cite finding IDs          LLM, validated, template fallback
```

- No findings â†’ **no LLM call.** Cost scales with value, and invented urgency is impossible.
- Every number in the output must exist in the input. The validator rejects and regenerates; if it still fails, a deterministic template is used.
- This is ADR-010. It is not negotiable per-feature.

---

## Assets already owned

| Asset | What it gives us | Catch |
|---|---|---|
| `eazypickins001-tech/changedetection.io` â€” fork of `dgtlmoon/changedetection.io` | **Apache-2.0**, 36.1kâ˜…. The Watch engine: per-element monitoring, price extraction, price history, restock detection, notifiers, REST API, Docker | Commercial-resale safe. Not a differentiator on its own |
| `eazypickins001-tech/open-seo` â€” fork of `every-app/open-seo` | **MIT**, 29.1kâ˜…. Keyword research, rank tracking, backlinks, site audit, AI visibility, MCP | Upstream hosts it at $10/mo. Commodity |

**The moat is not the code.** It is the confirmed match graph + accumulated price history + the bundle + local payment rails. See `docs/ANALYSIS.md`.

---

## Reality check before any code

- OpenSEO is a **Cloudflare Workers** app (Vite + wrangler + Drizzle + D1, Postgres via Hyperdrive) and ships `compose.yaml` for Docker self-host. **It cannot run on Vercel** without a rewrite.
- It therefore deploys to **Cloudflare's free plan at $0** â€” no rewrite, no server bill. Vercel was wrong twice: Hobby is non-commercial, and the app cannot run there.
- changedetection.io is **Python**, runs on Docker, needs a real scheduler and a browser for hard targets. It **cannot** run on Workers.
- So the split is: Rank â†’ Cloudflare free Â· Watch â†’ Docker locally Â· Contabo (~$7â€“9/mo) only when Watch must be always-on for paying customers. Never 178.18.246.145 â€” that box serves FleetOps for a live customer.
- Price data: **DataForSEO** ($0.60/1k standard queue) is the only provider covering keyword volume, backlinks and audits. **Serper** ($1/1k, 2,500 free) covers rank checks only.

---

## Documents

| Doc | Purpose |
|---|---|
| [ROADMAP.md](ROADMAP.md) | Phases 0â€“5, scope, exit criteria |
| [docs/DEFINITION-OF-DONE.md](docs/DEFINITION-OF-DONE.md) | What "done" means, phase by phase, plus kill criteria |
| [docs/ANALYSIS.md](docs/ANALYSIS.md) | Market, competitors, licence traps, moat, unit economics, risks |
| [docs/MARKETING.md](docs/MARKETING.md) | Positioning, ICP, pricing, coupon offers, country tiers, 30/60/90 |
| [docs/DECISIONS.md](docs/DECISIONS.md) | ADR-001 â€¦ ADR-013 |
| [docs/MATCHING.md](docs/MATCHING.md) | Deterministic matching tiers, confirm flow, feedback loop |
| [docs/ANALYTICS.md](docs/ANALYTICS.md) | PostHog Cloud rules, event schema, what must never be sent |
| [docs/GROWTH-PLANS.md](docs/GROWTH-PLANS.md) | Coupon schema, codes, MRR reporting rules |
| [docs/THIRD-PARTY-NOTICES.md](docs/THIRD-PARTY-NOTICES.md) | Licence obligations we must keep |
| [docs/DEV-SETUP.md](docs/DEV-SETUP.md) | Node, Docker, keys, provider verification |
| [docs/ICP-LIST.md](docs/ICP-LIST.md) | The 10 named targets (Phase 0 deliverable) |
| [docs/TEST-CORPUS.md](docs/TEST-CORPUS.md) | 5 public storefronts used to prove the matcher |

## Dev quickstart

Requires Node >= 22. There are **no runtime dependencies** â€” TypeScript is a dev dependency only.

```bash
npm install
npm test      # normalisation, price extraction, matching, rules, narrative
npm run demo  # facts -> rules -> narrative with a fake LLM, no network
```

`npm run demo` prints a brief built purely from findings, then a deliberately hallucinating LLM being rejected by the validator and replaced by the deterministic template.

## Web portal

`web/` is a Next.js app: magic-link login, a dashboard, and the confirm queue.

```bash
cd web
npm install
npm run dev     # http://localhost:3100
npm test        # session signing tests
npm run build
```

Configuration lives in `web/.env.example` — `DATABASE_URL`, `TENANT_KEY`, `AUTH_SECRET`,
`ALLOWED_EMAILS`. Without Resend configured the sign-in link is printed to the console.

Deployment and the loopback/TLS rules are in `deploy/web/README.md`.

## Run the brief

```bash
npm run brief                                                    # fetch via the Watch browser
npm run brief -- examples/catalogue.csv examples/competitors.json
node --env-file-if-exists=.env dist/src/brief.js --no-fetch      # regenerate from stored prices
```

- First run is a **baseline** — no findings, because every rule needs two observations.
- Second run produces findings. That is by design, not a bug.
- `data/state.json` holds price history; `data/brief.html` is the rendered brief. Both gitignored.
- `BROWSER_WS_ENDPOINT` points at the Chrome service (`ws://sockpuppetbrowser:3000` on the server).
- A failed source is reported under **Sources unavailable** — never as a price of zero.

## Confirm the matches

The brief lists pairs it is not confident about. Decisions persist and are honoured on every later run:

```bash
node dist/src/confirm.js list
node dist/src/confirm.js approve 2
node dist/src/confirm.js reject 3 "pack size differs"
node dist/src/confirm.js link 3 1        # attach an unmatched row to a fetched source
node dist/src/confirm.js ignore 4        # stop asking about this row
node --env-file-if-exists=.env dist/src/brief.js --no-fetch
```

- **Approve** promotes a pair to alertable with `method=human`, even if the matcher would never have proposed it.
- **Link** attaches a catalogue row the matcher could not identify to a competitor page that was actually fetched. Stored as `confirmed`, marked `method=linked`.
- **Reject / Ignore** remove it permanently; it is never offered again.
- Every decision is stored in the store (JSON or Postgres) — this is the confirmed match graph, and the only compounding asset in the product.

What runs where right now:

| Piece | State |
|---|---|
| Deterministic core (normalise, match, rules, narrative) | âœ… built + tested |
| `db/001_init.sql` facts schema | âœ… written |
| `compose.yaml` (Postgres + Watch engine) | âœ… written |
| Rank â†’ Cloudflare free | â³ not deployed yet |
| Watch locally | âš ï¸ **Docker is not installed on this machine.** Use Docker Desktop, or changedetection.io's `pip install changedetection.io` path |

## Explicitly out of scope (v1)

WhatsApp, invoicing, receipt OCR, booking, ERP, Laravel, Kubernetes, native mobile, a second SEO brand. Adding any of these is a re-plan â€” see `DEFINITION-OF-DONE.md#non-goals`.
