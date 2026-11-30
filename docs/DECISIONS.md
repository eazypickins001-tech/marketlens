# Decisions (ADRs)

Each decision is dated, stated once, and not re-argued unless its trigger fires.

---

## ADR-001 - Brand: Ajira umbrella, `marketlens.ajira.online`
**Accepted.** Product sits under Ajira. One brand until one brand has revenue.

## ADR-002 - OpenSEO fork IS the SEO product, not a rank-check helper
**Accepted, amended 2026-11-29.** The fork ships keyword research, rank tracking, backlinks, site audit, AI visibility and MCP. It is deployed as its own application at `seo.getajira.online` (ADR-029) and sold as one of the two products.

**Why the amendment:** the original wording ("build on open-seo for Rank") let the roadmap degrade into "one rank-check step inside an email". That was the wrong shape for a Semrush alternative.

**Hard dependency:** OpenSEO cannot function without DataForSEO. Keyword volume, backlinks and audits are not available from Serper. The account holds $1, so Phase A is blocked until the $50 minimum deposit is funded.

**Caveat:** 29.1k stars / 4,132 forks / MIT / upstream hosts it at $10/mo. The code is not a moat. The strategy layer (ADR-028) and the price-side match graph are.

## ADR-003 - ~~One product first: Rank. Watch is Phase 4.~~ **SUPERSEDED by ADR-014**
Superseded on 2026-11-28. Reason: with `changedetection.io` (Apache-2.0) already owned, Watch does not start from zero; the build-order argument that motivated this ADR no longer holds.

## ADR-004 - Data: DataForSEO primary; Serper for rank checks
**Accepted.** DataForSEO ($0.60/1k standard queue, $50 minimum deposit) is the only provider covering keyword volume, backlinks and audits. Serper ($1/1k, 2,500 free) covers SERP only.
**Practical:** Phase 1 rank checks run on Serper free credits; buy the DataForSEO deposit when a tenant needs keyword research.
**Revisit if:** a provider offers keyword + backlink data under $0.60/1k.

## ADR-005 - ~~Hosting: Docker + Postgres on a dedicated small VPS. Not Vercel.~~ **SUPERSEDED by ADR-015**
Superseded on 2026-11-28. The "not Vercel" conclusion was correct (OpenSEO is a Workers app). The jump to a paid VPS was premature - Cloudflare's own free plan hosts the prototype at $0. See ADR-015.

## ADR-006 - Explicit non-goals for v1
**Accepted.** No WhatsApp, invoicing, OCR, booking, ERP, Laravel, Kubernetes, native mobile, second SEO brand. Adding any is a re-plan.

## ADR-007 - Phases gate on exit criteria, not on code existing
**Accepted.** See `DEFINITION-OF-DONE.md`.

## ADR-008 - Payments: Stripe + one local rail
**Accepted.** Stripe first; add M-Pesa or MoMo as the single local rail when the first non-card customer appears. Manual invoicing is allowed for the first 10.

## ADR-009 - Africa first, global-ready
**Accepted 2026-11-28.** Launch in African tier-1 markets; build for global from day 1 (6 currencies, timezone-safe timestamps, no hardcoded locale, i18n-ready strings).
**Consequence accepted:** lower willingness to pay and mobile-money expectation. We keep list prices and discount through coupons, not price cuts.
**Trigger to expand:** Phase 5 exit criteria met.

## ADR-010 - Architecture: Facts → Rules → Narrative
**Accepted 2026-11-28.** Three layers. The LLM never computes a number.
- Facts: `price_history`, `serp_position`, `matches` - deterministic, stored, replayable.
- Rules: versioned, unit-tested, emit structured findings.
- Narrative: LLM constrained to findings; a validator rejects any number absent from input; deterministic template fallback.
- No findings → no LLM call.
**Why:** makes "AI opinion based on real data" an enforced property, removes hallucinated urgency, and aligns cost with value.
**Revisit only with a written exception per rule** - never per feature.

## ADR-011 - Deterministic matching in v1; AI only as a tie-breaker
**Accepted 2026-11-28.** Tiers 1–3 are deterministic (GTIN/SKU → brand+title → scored fuzzy). LLM may *suggest* for tier 3 but never auto-accepts. No alert fires on an unconfirmed match. Every confirm/reject is persisted and feeds the matcher.
**Why:** the confirmed match graph is the only compounding asset we have.
**Revisit if:** precision cannot exceed 90% after two iterations (kill criterion).

## ADR-012 - PostHog Cloud for internal analytics only
**Accepted 2026-11-28.** Free tier for product analytics, surveys, flags and LLM observability.
- Never send SKU, price, competitor URL or customer identifier.
- Session replay **disabled** on catalogue, price and brief screens.
- Flags never gate entitlements; those live in Postgres.
- **Never self-host PostHog** (ClickHouse/Kafka/8–16 GB RAM).
**Licence note:** repo is MIT **except `ee/`** - never white-label or resell it.
**Umami (MIT)** remains the Phase 5 option for customer-facing analytics. Plausible (AGPL) is excluded.

## ADR-013 - Coupons in Postgres; MRR reported at list price
**Accepted 2026-11-28.** Coupons are rows, not Stripe-only objects, so bank/MoMo customers can use them. Acquisition discounts are time-boxed; lifetime discounts only for a capped founding cohort.
**Why:** protects the $19 anchor and keeps the Phase 3 gate meaningful.

## ADR-014 - ~~One product: the brief. Both modules ship together in Phase 1.~~ **SUPERSEDED by ADR-027**
Superseded 2026-11-29. "One product: the brief" was the wrong shape. It folded a full SEO application into one section of an email and removed the Semrush-alternative positioning the project exists for.

## ADR-015 - Prototype on Cloudflare free; Docker locally; Contabo only when Watch must be always-on
**Accepted 2026-11-28.** Supersedes ADR-005.

**Correction of record:** ADR-005 correctly ruled out Vercel but then jumped straight to a paid VPS. Vercel was wrong twice - Hobby is non-commercial (ToS §4) *and* the app cannot run there. A paid box is also unnecessary for a prototype.

**Verified 2026-11-28:** Workers Free includes Durable Objects with SQLite storage, Workflows (3,000 steps/day), D1 (5 GB), R2 (10 GB), KV, cron triggers and Browser Rendering (10 min/day), and **permits commercial use**. Workers Paid is $5/mo minimum.

**Plan**
| Component | Prototype | Cost |
|---|---|---|
| Rank (`open-seo`) | Cloudflare Workers, Free plan | $0 |
| Watch (`changedetection.io`) | Docker on the local machine | $0 |
| Contabo VPS | only when Watch must run always-on for paying customers | $7–9/mo |

**Why Watch cannot follow Rank to Workers:** `changedetection.io` is Python, needs a scheduler and a browser for hard targets.

**Hard cap:** on Free, exceeding 100k requests/day returns Error 1027 until midnight UTC. **Never put a paying customer on the free plan** - move to Workers Paid at first paying tenant.

**Never** deploy to 178.18.246.145.
**Revisit if:** Workers Paid + R2 exceeds the cost of a VPS, or Watch reliability demands a dedicated box earlier than Phase 3.

## ADR-016 - Rank providers behind one interface; Serper is the default
**Accepted 2026-11-28.** Implements the "have both, choose" requirement without forking code.

```
SerpProvider.fetchSerp({ keyword, location, language, depth }) -> SerpResult[]
  ├── serper      POST google.serper.dev, X-API-KEY, ~2.5 s
  └── dataforseo  HTTP Basic, live ($2.00/1k, ~5 s) or queue ($0.60/1k, ~5 min)
```

Selected by `RANK_PROVIDER=serper|dataforseo`; DataForSEO mode by `DATAFORSEO_MODE=queue|live`.

**Verified on this account, 2026-11-28**
- Serper: 7–8 clean organic URLs for "led bulb kigali", ~2.5 s.
- DataForSEO: credentials valid, balance $1.00, timezone Africa/Kigali - but **every organic result is a `google.com/goto` redirect with `domain=google.com`**, in Rwanda *and* Kenya, on desktop profile too. A redirect cannot be matched to a storefront, so no rank can be computed.

**Consequences**
1. **Serper is the rank provider.** DataForSEO stays wired for keyword volume, backlinks and audits, which it does correctly.
2. The DataForSEO adapter now **throws** when a SERP contains organic items but zero usable URLs. Returning an empty list silently hid the problem and produced a "0 results" brief.
3. Re-test DataForSEO rank URLs before any switch - the limitation may be account-plan specific, not permanent.

**Cost note:** DataForSEO bills per 10 results, so `depth: 100` costs 10× `depth: 10`. The default is 10.

## ADR-017 - Watch prototype runs on the Coolify host, hard-capped
**Accepted 2026-11-28.** Amends the "never 178.18.246.145" line in ADR-015/ADR-005, knowingly and with limits.

**Why the original target failed:** 84.247.129.45 answers only on 80 and 443 (a standalone Traefik, `CN=TRAEFIK DEFAULT CERT`). SSH is closed from the developer machine **and** from 178.18.246.145 itself (`nc` to :22 times out). Without Contabo console access it cannot be deployed to.

**Accepted risk:** 178.18.246.145 also runs Coolify, the FleetOps console and Traccar for 40 trucks. A prototype there shares fate with a paying customer.

**Controls, all mandatory:**
- Separate compose project `marketlens-watch` in `/opt/marketlens/watch`.
- Hard memory caps: `changedetection` 320 MB, `sockpuppetbrowser` 1024 MB.
- `MAX_CONCURRENT_CHROME_PROCESSES=1`.
- Bound to `127.0.0.1:5001` (host port 5000 is already published by another service); **no** public port, **no** Traefik labels until auth exists.
- Log rotation capped at 10 MB × 3.
- Rollback is `docker compose down`; the datastore volume is the only state.

**Host load at deployment time (2026-11-28):** 17 containers, ~2.6 GB resident, 4.4 GB available of 7.8 GB.

**Deployed 2026-11-28:** both containers `Up`, `HTTP 200` on `127.0.0.1:5001`, `changedetection` 114.6 MiB / 320 MiB, `sockpuppetbrowser` 69.4 MiB / 1024 MiB, host still had 4.2 GB available.
**Image source:** Docker Hub (`dgtlmoon/…`), not `ghcr.io` - the first pull over the host's IPv6 route failed with `connection reset by peer` at 141/386 MB.

**Exit trigger:** any sustained memory pressure on the host, or a dedicated VPS becoming available. Then move per `deploy/watch/README.md` and raise the caps.

**Unresolved:** 84.247.129.45's firewall. If Contabo console access appears, this ADR can be revisited - the compose file is already portable.

## ADR-018 - Price extraction order: meta → JSON-LD → text
**Accepted 2026-11-28.** Verified against live storefronts.

- **kigalidiscount.com** exposes `product:price:amount=35,000` + `product:price:currency=RWF` *and* matching JSON-LD.
- **sahasraelectronics.rw** exposes neither and has no price in its text - it is a spec sheet. It is a Rank target, never a Watch target.

Rules:
1. Prefer `<meta property="product:price:*">`, then schema.org `offers.price`, then a currency-anchored text scan (`src/core/price.ts`).
2. **`RF` is a currency.** Rwandan storefronts print `35,000 RF`; it is aliased to RWF alongside FRW.
3. Because `RF` also appears in radio specs (`RF 433MHz`), each currency has a plausibility floor - RWF/KES/TZS/UGX ≥ 500/20/500/500, USD/EUR/GBP ≥ 1.
4. Structured and text results that disagree become a finding, never a silent pick.

## ADR-019 - Storage behind one interface: JSON locally, Postgres on the server
**Accepted 2026-11-28.**

```ts
Store { getSeries, appendPoint, getDecisions, recordDecision, getPending, setPending, close }
  ├── json      ./data/*.json - no Docker, no dependencies, one tenant
  └── postgres  price_observation, match_decision, match_pending
```

- **`STORE` is explicit**, `json` by default. It is *not* inferred from `DATABASE_URL`: a developer copying `.env.example` got `ECONNREFUSED` from a Postgres that did not exist, and the error carried no hint. A warning prints when `DATABASE_URL` is set but `STORE` is not.
- Postgres applies its own idempotent DDL at start-up (`db/002_pipeline.sql`), so there is no migration step to forget.
- Tables are **text-keyed** (`sku:…`, URLs). `db/001_init.sql` remains the eventual normalised schema; faking surrogate keys now would only have to be unwound.
- The JSON store sorts series ascending, because the contract says so and the rules assume the last point is current. Postgres gets it from `ORDER BY`.
- JSON writes are atomic (temp file + rename).
- Both stores cap history at 90 points per competitor item.

**Verified:** the JSON implementation is covered by the store tests; Postgres is smoke-tested on the server.

**Deployed 2026-11-28** on 178.18.246.145: `marketlens-db` (postgres:16-alpine, 384 MB cap, 127.0.0.1:5433), app at `/opt/marketlens/app` with `STORE=postgres`, `TENANT_KEY=ajira`. First live run fetched 2/2 sources via the browser (Kigali Discount through meta tags, Murukali through JSON-LD), second run produced 1 finding, and `price_observation` held 4 rows across 2 runs.

**Live finding:** the Xiaomi catalogue row lands in *unmatched*, not the confirm queue, because that page exposes no `brand` and tier 3 requires brand equality. Two options at the next milestone: loosen tier 3 to title-only at lower confidence, or let a human link unmatched rows manually. Manual linking is safer and also grows the match graph.

## ADR-020 - Unmatched rows are linkable by hand, not guessed
**Accepted 2026-11-28.** Triggered by the first live run: a Xiaomi product went to *unmatched* because its page exposes no `brand`, and tier 3 requires brand equality.

**Decision:** keep the matcher strict, and let a human attach the row.

- Unmatched rows enter the confirm queue with `method = "unmatched"`, `tier = 4`, `competitorItemId = ""`.
- `confirm.js link <row> <source>` records a `confirmed` decision for that pair. The brief then creates the match with `method = "linked"` - provenance survives, it is never relabelled as a plain approval.
- `confirm.js ignore <row>` records a rejection against the empty target. Those rows stop being offered, and stay untracked.
- The chosen source must be a URL fetched in the last run, so `link` can only point at something we can actually monitor. `data/sources.json` records what was fetched.
- `approve`/`reject` on an unmatched row is a clear error, not a silent no-op.

**Why not loosen tier 3:** that trades precision for coverage, and precision is the product. A wrong link produces a confident wrong alert.

**Revisit if:** linking is used on more than ~20% of a catalogue - that means the matcher, or the data the pages expose, is the problem.

## ADR-021 - Delivery is a scheduled run and a file, not a dashboard
**Accepted 2026-11-29.** The product is a weekly brief that arrives, not a tool you log into.

- Schedule: `marketlens-brief.timer`, `OnCalendar=Mon *-*-* 08:00:00 Africa/Kigali`. The timezone is explicit because the host runs CET and the customer is in EAT.
- `Persistent=true` so a missed run executes after downtime rather than being skipped.
- Output: `data/brief.html` plus the store. **There is no public URL and no UI.**
- A run where every source fails exits non-zero, so `systemctl --failed` surfaces it. A partial failure stays successful and appears under *Sources unavailable*.

**Why no URL yet:** `changedetection.io` has no authentication, so the only safe surface today is loopback (ADR-017). Bolting a viewer on now would mean building auth, tenancy and sessions to look at a file one user already receives. Email delivery is the next step for the product; a viewer is a convenience, not the product.

**Revisit if:** a customer asks to log in rather than read an email, or a second tenant needs its own brief.

## ADR-022 - A real web portal: Next.js, magic-link login, two screens
**Accepted 2026-11-29.** Supersedes the "one server-rendered screen, no framework" recommendation, because the requirement is an attractive product surface with proper login, not a form.

**Stack:** Next.js 15 (App Router) + React 19 + Tailwind 4 + `pg`, in `web/`, on the Postgres the CLI already writes to.

**Screens, and only these:**
1. `/login` - magic link. No passwords, no registration, no reset flow.
2. `/dashboard` - tracked sources, confirmed links, pending count, recent price movements between the last two collections.
3. `/confirm` - the moat: approve, reject, link an unmatched row to a monitored page, ignore.

**Auth:** single-use token emailed via Resend, stored as a SHA-256 hash in `web_login_token`, 20-minute expiry. Session is an HMAC-SHA256 signed cookie (14 days). `ALLOWED_EMAILS` is an allowlist that **locks everyone out when empty** - a missing config cannot expose the portal.

**Exposure:** binds `127.0.0.1:3100`. No public hostname until DNS and TLS exist, because `COOKIE_SECURE=true` over plain HTTP would make logins fail silently.

**Why not extend `open-seo`:** it is a Cloudflare Workers app with its own auth and tenancy. Grafting our confirm queue into it couples two products before either has a customer.

**Cost accepted:** a second runtime to patch on a host that also runs a live customer's GPS. Mitigated by the loopback bind and a memory-light Next build.

**Revisit if:** more than ~5 screens, or a second tenant needs separate logins - that is when auth becomes tenancy and this design stops being enough.

## ADR-023 - The portal is public behind Traefik, on an sslip.io hostname
**Accepted 2026-11-29.** Supersedes the loopback-only rule in ADR-022 for the **web app only**; `changedetection.io` stays on loopback.

**Blocker found:** `ajira.online` does not exist - no NS, no A record anywhere. There was nothing to issue a certificate for.

**Chosen host:** `marketlens.178.18.246.145.sslip.io`, which resolves to this server by construction. Let's Encrypt issues over HTTP-01, so the portal is real HTTPS with zero DNS work. Verified: `CN=marketlens.178.18.246.145.sslip.io`, issuer `Let's Encrypt`.

**Networking:** the web app binds **10.0.0.1:3100** (docker0), because inside the proxy container `host.docker.internal` resolves to 10.0.0.1, not 127.0.0.1 - binding loopback gave a 502. Port 3100 is not reachable from the internet; verified closed from outside.

**Router:** `/data/coolify/proxy/dynamic/marketlens.yaml`, file provider (watched, no restart). Repo copy at `deploy/traefik/marketlens.yaml`.

**Auth hardening now that it is public:** `COOKIE_SECURE=true`, so the session cookie is never sent over plain HTTP. The allowlist (`ALLOWED_EMAILS`) is the only thing standing between the internet and the confirm queue - it is not optional.

**Move to a real domain:** the intended domain is **`getajira.online`**, not `ajira.online` - the latter has no NS records and does not exist. `getajira.online` is active in Cloudflare.

Blocked: the wrangler OAuth token on this machine lists zones but **cannot read or write DNS records** (`code 10000 Authentication error` on `/dns_records`), and no DNS-scoped API token exists locally. Needed:

```
Type A · Name marketlens · Content 178.18.246.145 · Proxy: DNS only (grey cloud)
```

Grey cloud so Let's Encrypt HTTP-01 reaches the origin. Once it resolves, add the second `Host()` rule to `deploy/traefik/marketlens.yaml`; Traefik issues the certificate itself.

**Resolved 2026-11-29:** the record was added by hand (the supplied API token never gained zone access - 403 on `/zones` even after being scoped to all zones). `marketlens.getajira.online` now answers on 1.1.1.1, 8.8.8.8 and 9.9.9.9, Let's Encrypt issued one certificate covering both hostnames, and the router keeps the sslip.io host as a fallback. Namecheap stays registrar-only; the subdomain is a Cloudflare DNS record, never a hosting feature.

## ADR-024 - Multi-tenant by email: signing in is signing up
**Accepted 2026-11-29.** Replaces the single global `TENANT_KEY`.

**Model**
- `web_tenant (tenant_key PK, owner_email UNIQUE, display_name)` maps a person to a scope.
- On first login an allowlisted address gets its own tenant: `tenant_key = slug(email)`, e.g. `denorgerald-3f2a`. Deterministic, readable, collision-retried.
- Every pipeline table (`price_observation`, `match_decision`, `match_pending`) was already keyed by `tenant_key`, so scoping was a query change, not a schema rewrite.
- `requireSession()` now returns `{ email, tenantKey, displayName }`; pages and actions pass that key explicitly. No ambient global.
- CLI: `--tenant <key>` on `brief.js` and `confirm.js` sets `TENANT_KEY` for that invocation, so the operator can run any tenant.

**Migration for existing data:** the demo tenant is `ajira`. Map the owner's email to it once rather than letting a new slug orphan the observations:

```sql
INSERT INTO web_tenant (tenant_key, owner_email, display_name)
VALUES ('ajira', 'denorgerald@gmail.com', 'Ajira Demo Store')
ON CONFLICT DO NOTHING;
```

**Security consequence:** the allowlist *is* the signup gate. Anyone on it gets a full tenant. Keep it to addresses you control until billing exists.

**Revisit if:** one person needs two shops (then tenants need a selector, not a 1:1 email mapping), or a team needs shared access (then `web_tenant_member`).

## ADR-025 - Billing: plans in code, trial computed on read, Stripe behind a guard
**Accepted 2026-11-29.**

**Model**
- `PLANS` in `web/lib/plans.ts` holds the list prices and the two limits that matter: competitor pages and catalogue rows. Prices match `docs/MARKETING.md`; MRR is reported at list (ADR-013).
- New tenants start a **14-day trial** automatically. The stored status is `trialing`; the *effective* status is computed on read, so a trial lapses on time even if no cron runs.
- `web_subscription` mirrors the plan, status, trial end, period end and Stripe ids.
- Onboarding enforces the limits and refuses new work when the status is not `trialing` or `active`.

**Stripe without the SDK.** One form-encoded POST for Checkout and one HMAC for the webhook do not justify a dependency. `verifyStripeSignature` is pure and unit-tested, including secret rotation (multiple `v1` values), stale timestamps and forged payloads.

**Webhook is gated, deliberately.** It returns `503` unless `STRIPE_SECRET_KEY` *and* a non-placeholder `STRIPE_WEBHOOK_SECRET` are set. A public endpoint that trusts a known placeholder would let anyone mint themselves a paid plan. Verified both ways: `200` with a valid signature wrote `growth/active`, `503` with nothing configured.

**No keys, no fake checkout.** The billing page renders the plans, shows the trial, and every upgrade button reads "Not available yet". It never pretends to charge someone.

**To go live:** set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_STARTER/GROWTH/AGENCY`, then point the Stripe webhook at `https://marketlens.getajira.online/api/stripe/webhook` for `checkout.session.completed` and `customer.subscription.*`.

**Revisit if:** a second payment rail is needed (local mobile money), or proration and invoices become support questions.

## ADR-026 - Precision is measured, not asserted
**Accepted 2026-11-29.**

`npm run precision` runs the deterministic matcher over `test/fixtures/matching-corpus.json` and exits non-zero when **auto-accepted precision (tiers 1-2)** falls below 95%, the gate in `DEFINITION-OF-DONE.md`.

**What it found immediately:** `Rice 1kg` and `Rice 1000 g` never matched, because titles normalised to `1kg` and `1000g`. Pack-size canonicalisation now converts single units to a base unit (`1kg` -> `1000g`, `1l` -> `1000ml`) before comparison. Multi-packs keep their `2 x` prefix, so `2 x 5kg` stays distinct from `10kg`.

Current result: 13 cases, 8 true pairs, precision 100%, recall 100%, 7 auto-accepted pairs at 100%.

**Honest limit:** the 13 cases were written by the same person who wrote the matcher. This is a **regression gate**, not market evidence. The Phase 1 exit criterion stays unmet until the corpus contains human-labelled pairs from real storefronts, which is why the fixture is a plain JSON file anyone can extend.

**Revisit if:** the gate passes on 100+ real labelled pairs. At that point the number means something.

## ADR-027 - Two products under one brand, sold separately with a bundle
**Accepted 2026-11-29.** Supersedes ADR-014.

| Product | Surface | Buyer's question it answers |
|---|---|---|
| **SEO** | `seo.getajira.online` | "Why don't I rank, and what are competitors doing that I am not?" |
| **Price Watch** | `marketlens.getajira.online` | "What do competitors charge, and what changed this week?" |
| **Bundle** | one login, both | "What should I do about either of those?" |

**One account.** One tenant scope, one Postgres, one invoice. The menu in each product links to the other, so the bundle is discoverable without forcing it.

**Why separate products, one brand:** the entry buyer differs. Someone hunting Semrush wants keyword data; someone watching prices wants alerts. A single "brief" page converts neither. But the strategy layer (ADR-028) only becomes useful when it can see both datasets, which is what the bundle sells.

**MarketLens stays the umbrella.** `seo.getajira.online` is a product surface, not a separate brand.

---

## ADR-028 - Strategy layer: facts, rules, narrative, then advice
**Accepted 2026-11-29.** Extends ADR-010 with a fourth layer. ADR-010 stops at describing what changed; this adds what to do about it.

```
FACTS      price_history, matches, serp_position, keyword_metrics,
           backlinks, audit_issues            (stored, replayable)
   down
RULES      PRICE_*, RANK_*, AUDIT_*, then OPPORTUNITY_* and RISK_*
           (deterministic, versioned, unit-tested)
   down
NARRATION  "what changed"                     (built)
   down
STRATEGY   "what to do about it"              (this ADR)
```

**The LLM receives opportunity objects, never raw pages or free text.** Each object carries an id, a subject, the evidence values and a confidence. The memo must cite ids; the existing number validator rejects any figure absent from the input; a template fallback exists.

**Why a separate rule layer for strategy:** without it the model writes "improve your SEO", which is worse than silence. With it, advice is traceable to a specific gap between a price and a ranking.

**First objects:** `RANK_GAP`, `UNDERCUT_RISK`, `CONTENT_GAP`, `AUDIT_BLOCKER`, `PRICE_ADVANTAGE`.

**Exit gate:** 0 unsupported numbers in 50 consecutive generations, and every sentence traceable to an opportunity id.

---

## ADR-029 - SEO is deployed standalone, joined by email
**Accepted 2026-11-29.**

OpenSEO is a Cloudflare Workers app (Vite + wrangler + Drizzle + D1/Postgres, Durable Objects, 5-minute cron) with its own auth. Three options were considered:

1. **Standalone + email bridge** - deploy as-is at `seo.getajira.online`, map identity by email, cross-link menus. **Chosen.**
2. **Re-auth through our magic links** - fork its session layer. Better UX, meaningful work.
3. **Extract modules into our Next app** - permanent merge burden. Rejected.

**Why 1:** it is the fork's native deployment path, it keeps security patching to upstream, and it does not couple two auth systems before either has a customer. Option 2 is a Phase E+ improvement if login friction shows up in support.

**Consequences:** two runtimes to operate (Workers + VPS), two deploy processes, and an identity mapping table that must stay in sync. Accepted knowingly.

**Deployed 2026-11-29.** `https://seo.getajira.online` returns 200 with a valid certificate; `open-seo-selfhost.denorgerald.workers.dev` also works. Provisioned: D1 (`DB`), KV (`KV`, `OAUTH_KV`), R2, and two Workers (`open-seo-selfhost`, `open-seo-selfhost-audit`). `AUTH_MODE=password`, so the first visitor claims the administrator account. `DATAFORSEO_API_KEY` is set from the base64 credential and the account holds $1.

**Blocked, not broken:** the Cloudflare account already uses all **5 cron triggers** allowed on the free plan (`ajira-api` 1, `fleetops-backup-ingest` 1, `grantstack` 3). OpenSEO needs 2, so the deploy failed at the cron step after the Workers and domain were already live. The app works; scheduled rank checks do not run.

**Resolved 2026-11-29.** `grantstack` was reduced from 3 crons to 1, freeing the 2 slots. The deploy then completed: 10 resources, `https://seo.getajira.online`, and the account now sits at exactly **5/5**.

**Note on consolidation, because it looks like waste and is not:** OpenSEO already dispatches every workflow from one place. Only `open-seo-selfhost` holds schedules (2: `*/5 * * * *` for rank checks and stale-audit reconcile, `17 3 * * *` for OAuth KV GC). The four Workflow Workers (`rank-check`, `site-audit`, `ai-visibility`, `local-rank`) are invoked from those runs, not scheduled separately. Merging the two into one would save a single slot at the cost of maintaining a divergent fork, with one failure mode taking down every scheduled job at once. Not worth it.

**Zero headroom remains.** Any new Worker with a cron, or an upstream change that adds one, will break the next deploy. Workers Paid ($5/month) removes that ceiling and lifts the audit page limit; it is no longer urgent, but it is the next infrastructure spend when the SEO product gets real use.

Three ways out, in order of preference:
1. **Workers Paid, $5/month** - 1,000 cron triggers, and it also lifts the audit page limit. This is the documented Phase A requirement.
2. Free a slot by removing crons from a disposable Worker.
3. Deploy without crons: the app works, but rank checks only happen when triggered by hand, which is not the product.

**Operational note for redeploys:** Alchemy re-spawns itself, so on Windows the child process must find Node 22.18+ on `PATH` (22.18 strips TypeScript by default). With the system Node 22.17 the deploy fails with `Unknown file extension ".ts"`. Put the 22.18 binary's directory first on `PATH` before running the CLI.

**Phase B, the menu bridge (2026-11-29).** MarketLens nav now links to `seo.getajira.online`, and the OpenSEO sidebar links back to `marketlens.getajira.online`. The fork change is committed to `eazypickins001-tech/open-seo` (`d6d75f1`) so it survives upstream pulls. Verified in both directions: the link is present in `/opt/.../web/app/(app)/layout.tsx` output and in the deployed client bundle `route-DGoJoIf7.js`.

**Identity bridge is email alignment only for now.** Both products hold the same address (`geraldnoria@gmail.com`), but there is no shared session: OpenSEO uses its own password accounts. True single sign-on means either Cloudflare Access in front of both or forking OpenSEO's session layer, and both are deferred until login friction shows up in support.

**Single sign-on, built 2026-11-30, not deployed.** MarketLens mints an HMAC-SHA256 token (`web/lib/sso.ts`, 2-minute life) and `/go/ranklens` redirects to `seo.getajira.online/marketlens-sso?token=...`. The fork adds a Better Auth endpoint `/marketlens/sso` modelled on its own Stripe Projects login plugin: verify signature, resolve the existing account, create a session, set the cookie. It deliberately does not create accounts. Committed as MarketLens `b7f647c` and fork `38087b3`.

**Blocker:** every deploy attempt failed with `TooManyRequests: Rate limited` from the Cloudflare Workers API, across roughly an hour and six attempts (probe upload, then the script-settings read). This is an account-wide API throttle, not a code fault. A local, uncommitted workaround in `deploy/alchemy/alchemy.run.ts` skips the plan probe (we already know the plan is Workers Free), which moved the failure one step later but did not clear the limit.

**Current behaviour is safe:** `SEO_SSO_ENABLED=false` in the portal, so the RankLens menu item redirects to the SEO sign-in instead of a missing handoff page. No broken link, one extra password.

**To finish (once the throttle lifts):**
1. `node --experimental-strip-types .../alchemy/bin/cli.js deploy deploy/alchemy/alchemy.run.ts --env-file .env.selfhost --stage selfhost --yes` with `CI=1`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and Node 22.18 on `PATH`.
2. `sed -i 's/^SEO_SSO_ENABLED=false/SEO_SSO_ENABLED=true/' /opt/marketlens/app/web/.env.local && systemctl restart marketlens-web`.

---

## ADR-030 - Packaging: separate plans, bundle at roughly 20 percent off
**Accepted 2026-11-29.** Advisory answer to "should SEO and Price Watch be sold separately".

| Plan | SEO only | Price Watch only | **Bundle** | Discount |
|---|---|---|---|---|
| Starter | $29 (1 project, 100 keywords) | $19 (5 rivals, 50 products) | **$39** | 19% |
| Growth | $79 (3 projects, 500 keywords, backlinks) | $49 (20 rivals, 500 products) | **$109** | 15% |
| Agency | $129 (10 projects, 2,000 keywords) | $99 (100 rivals, 2,000 products) | **$199** | 13% |

**Why separate entry plans:** the two buyers differ, and a single price forces one to pay for what they do not want. Semrush Pro is roughly $140/month, so $29 at entry is a different conversation entirely.

**Why the bundle is not deeper:** the strategy layer needs both datasets, so the bundle is the product we actually want people on. But discounting past ~20% makes the separate plans look like a trap, and every bundle discount is margin given away on customers who would have bought both anyway.

**Limits are the real gate:** keywords tracked, backlink lookups, audit runs per month, competitor pages, catalogue rows. Enforced at onboarding and at run time, not on an honour system.

## ADR-031 - The admin panel is a full operator surface, not a read-only report
**Accepted 2026-11-30.** Supersedes the earlier "read-only first" recommendation, which was wrong: an operator who cannot fix a customer's plan or profile still has to open psql, which is the thing a panel exists to remove.

**Scope**
- Edit tenant profile: display name, and (in a guarded follow-up) owner email.
- Edit subscription: plan, status, trial end, and per-tenant limit overrides.
- Operate: trigger a run for one tenant, resend a brief.
- Read: usage, last run, failures.

**Security, non-negotiable**
- `ADMIN_EMAILS` is a separate allowlist from `ALLOWED_EMAILS`. Customer signup and operator access must never be the same list.
- **Every write is audited**: `admin_audit` stores admin email, tenant, action, before and after as JSON. No silent changes.
- A non-admin is redirected to their dashboard rather than shown a 403, so the panel is not advertised.
- Impersonation, refunds and tenant deletion need a reason field before they ship.

**Built 2026-11-30:** allowlist, admin page, per-tenant form (display name, plan, status), audit log, nav link visible only to admins. Verified live: an admin save returned `303 -> /admin?saved=ajira`, the row changed to `growth/active`, an audit row was written, and a non-admin got `307 -> /dashboard`.

**Still to build:** owner email change, limit overrides, trigger run, resend brief, delete tenant.

---

## Open questions

1. Which VPS: new Contabo Cloud VPS (~$7) or the spare 84.247.129.45? Need `free -h` / `df -h`.
2. Do Serper and Bright Data permit reselling derived rank data to end customers? Read their ToS - legal, not technical.
3. Does the open-seo rank-check layer allow a provider swap, or is it coupled to DataForSEO? Read `src/` before designing.

---

## Verified facts (2026-11-28)

- `every-app/open-seo`: MIT, 29,134★, 4,132 forks, hosted $10/mo. Stack: Vite + wrangler, Drizzle, D1, Postgres via Hyperdrive, R2, KV, Durable Objects, Workflows, cron `*/5 * * * *`.
- `dgtlmoon/changedetection.io`: Apache-2.0, 36,104★, Python, active (pushed 2026-11-27).
- `apify/crawlee`: Apache-2.0, 26,606★. `scrapinghub/price-parser`: BSD-3, 352★.
- `PostHog/posthog`: 41,212★, MIT **except `ee/`** (GitHub reports NOASSERTION). `umami-software/umami`: MIT, 40,452★. `plausible/analytics`: AGPL-3.0.
- DataForSEO $0.60/1k standard, $1.20 priority, $2.00 live, $50 minimum deposit.
- Serper $1.00/1k, 2,500 free, no card. Bright Data $1.50/1k, 5,000 free/mo.
- Vercel Hobby is non-commercial (ToS §4); Pro $20/mo; Hobby cron daily-only.
