# Dev setup

## Node

Node >= 22. TypeScript is the only dev dependency; the runtime has none.

```bash
npm install
npm test              # 48 tests, no network, no keys
npm run demo          # facts -> rules -> narrative with a fake LLM
```

## Keys

Copy `.env.example` to `.env` and fill it in. `.env` is gitignored and must never be committed.

| Variable | Needed for |
|---|---|
| `RANK_PROVIDER` | `serper` (default) or `dataforseo` |
| `SERPER_API_KEY` | rank checks |
| `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` | keyword volume, backlinks, audits |
| `DATAFORSEO_MODE` | `queue` ($0.60/1k, ~5 min) or `live` ($2.00/1k, ~6 s) |

Verify live providers with one real query each:

```bash
npm run verify:ranks                                   # uses RANK_PROVIDER from .env
$env:RANK_PROVIDER='dataforseo'; $env:DATAFORSEO_MODE='live'; npm run verify:ranks
```

Known limitation: on the current DataForSEO account every organic URL is a
`google.com/goto` redirect, so rank checking fails loudly there. Use Serper.
See ADR-016.

## Docker (required for Watch)

Docker is **not installed on this machine yet**. The Watch engine
(`changedetection.io`) is Python and needs Docker, plus a separate headless
Chrome service for JS-rendered product pages.

Recommended on Windows:

1. Install Docker Desktop (free under 250 employees and $10M revenue).
2. It enables WSL2 automatically; reboot if prompted.
3. Confirm: `docker --version` and `docker compose version`.

Why not `pip install changedetection.io` on Windows: the app installs, but you
also need Playwright + Chromium wired via `PLAYWRIGHT_DRIVER_URL`, and most
e-commerce product pages are JS-rendered. Docker gives you the browser service
in one file.

```bash
docker compose up -d postgres changedetection sockpuppetbrowser
docker compose ps
```

Local endpoints:

| Service | URL |
|---|---|
| Postgres | `127.0.0.1:5433` (marketlens/marketlens) |
| changedetection | `http://localhost:5000` |

`changedetection.io` has **no authentication**. Keep it on `127.0.0.1`.

## Storage

`STORE` is explicit - it is never inferred from `DATABASE_URL`.

| Value | Where | Use |
|---|---|---|
| `json` (default) | `./data/*.json` | local work, no Docker, one tenant |
| `postgres` | `DATABASE_URL` | the server, and anything multi-tenant |

```bash
STORE=json node --env-file-if-exists=.env dist/src/brief.js --no-fetch
```

For Postgres on the server see `deploy/db/README.md`. The app creates its tables
on first run; nothing to migrate by hand.

## Watch on the server

See `deploy/watch/README.md`. It targets 84.247.129.45, which already runs
Docker. SSH there is currently closed on 22/2222/2022, so the deploy is blocked
until a port is known.

## Windows notes

- npm scripts that use globs are quoted (`"dist/test/*.test.js"`) because cmd.exe
  does not expand them.
- `--env-file` is built into Node 22; there is no dotenv dependency.
