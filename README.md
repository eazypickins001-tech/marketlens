# MarketLens

SEO and competitor price intelligence for SMBs. Part of the Ajira suite.

- **Site (planned):** https://marketlens.ajira.online
- **Status:** Phase 0 — decisions and access. **No product code written yet.**
- **Repo:** private

## What it is

Two products, one login, one Postgres, one bill:

1. **Rank** — where the customer ranks for the keywords that make them money, and where competitors sit.
2. **Watch** — what competitors charge, when it changes, with an alert.

They share one pipeline: fetch public web data → store history → deterministic rules → LLM narration → one weekly digest.

## Why this pairing

The SMB question is a single question: *"Is this customer choosing them over me, and why?"*
Rank answers the discovery half. Watch answers the price half.

Either product alone is a commodity. The **combination, plus accumulated price history, plus local support** is the asset.

## Assets already owned

| Asset | What it gives us | Catch |
|---|---|---|
| `eazypickins001-tech/open-seo` — fork of `every-app/open-seo` | Complete SEO app: keyword research, rank tracking, backlinks, site audit, AI visibility, MCP server | MIT, but **29.1k stars / 4,132 forks**. Not a moat. Upstream hosts it at $10/mo |
| `eazypickins001-tech/changedetection.io` — fork | Battle-tested change detection + alerting engine | Free and widely self-hosted |

## Reality check before any code

- OpenSEO is a **Cloudflare Workers** app: Vite + wrangler + Drizzle + D1, Postgres opt-in via Hyperdrive. It ships a `compose.yaml` for Docker self-host.
- **It cannot run on Vercel.** Rank checks run on a 5-minute cron, Workflows and Durable Objects. Porting to Vercel is a rewrite, not a deploy.
- It needs **DataForSEO** for keyword volume, backlinks and site audits. Bright Data and Serper return SERP results only — enough for rank checks, not for the rest of the product.

## Documents

| Doc | Purpose |
|---|---|
| [ROADMAP.md](ROADMAP.md) | Phases 0–5, scope and exit criteria |
| [docs/DEFINITION-OF-DONE.md](docs/DEFINITION-OF-DONE.md) | What "done" means, phase by phase, plus kill criteria |
| [docs/ANALYSIS.md](docs/ANALYSIS.md) | Market, competitors, moat, unit economics, risks |
| [docs/MARKETING.md](docs/MARKETING.md) | ICP, positioning, pricing, channels, 30/60/90 |
| [docs/DECISIONS.md](docs/DECISIONS.md) | ADRs — what we chose and why |

## Explicitly out of scope (v1)

WhatsApp Sales Desk, invoicing, receipt OCR, booking, ERP, Laravel apps. See [DEFINITION-OF-DONE](docs/DEFINITION-OF-DONE.md#non-goals).
