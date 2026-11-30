# Roadmap

Two products, one account, one fact store. Sold separately, bundled by default.

**Strategic rules**
- **MarketLens is the affordable alternative to Semrush for the African market**, plus competitor price monitoring. Not a brief with an SEO widget.
- Both products share one login, one tenant scope, one Postgres.
- **Facts -> Rules -> Narrative -> Strategy** (ADR-010, ADR-028). The LLM never computes a number.
- SEO is the OpenSEO fork (MIT), deployed standalone at `seo.getajira.online` (ADR-029). MarketLens links to it from the menu, and links back.
- Matching ships in v1 (ADR-011). It is the price-side moat.

---

## Product map

| Product | Where | What it does |
|---|---|---|
| **SEO** | `seo.getajira.online` | Keyword research, rank tracking, backlinks, site audit, AI visibility, competitor insights. OpenSEO fork, MIT |
| **Price Watch** | `marketlens.getajira.online` | Competitor prices, change detection, deterministic matching, confirm queue, weekly brief |
| **Bundle** | both | One account, one fact store, one strategy memo over both datasets |

---

## Phase A - Deploy the SEO product (Week 1-2)

**Blocker, stated plainly:** the OpenSEO data layer requires DataForSEO. Keyword volume, backlinks and site audits are not available from Serper. The account currently holds **$1** of credit, which is enough to prove the integration and nothing more. Production use needs the **$50 minimum deposit**.

**Scope**
- Fund DataForSEO (or explicitly accept a reduced SEO product, see Risks).
- Deploy the OpenSEO fork to Cloudflare, `seo.getajira.online`, its native target.
- Wire the fork to our Postgres for tenant identity (Drizzle schema mapping).
- Run one real domain with 20 keywords for 7 days.

**Exit criteria**
- A real domain tracks 20 keywords for 7 consecutive days, unattended.
- Keyword research returns volume and difficulty for that domain.
- A site audit completes and stores issues.
- Cost per tenant per month measured for keywords, backlinks and audits.

---

## Phase B - One account, one menu (Week 3)

**Scope**
- Email bridge: a MarketLens user lands in the same tenant on `seo.getajira.online` without a second signup.
- Menu links both ways: SEO in the MarketLens nav, Price Watch in the SEO nav.
- Single nav, single brand: MarketLens is the umbrella.

**Exit criteria**
- Sign in once, reach both products, see the same tenant name.
- No second password prompt in the normal path.
- A user with no SEO project sees a clear "start a project" state, not an empty dashboard.

---

## Phase C - One fact store (Week 4-5)

**Scope**
- SEO facts (keyword metrics, positions, backlinks, audit issues) land in the tenant scope our portal already queries.
- Portal dashboard shows SEO and price side by side for one tenant.
- A daily job keeps SEO positions current.

**Exit criteria**
- One tenant, one query path, both datasets.
- Dashboard renders both without a page reload.
- Backfill of 7 days of positions works after a cold start.

---

## Phase D - The strategy layer (Week 6-8) - the differentiator

Deterministic first, AI second. This is the part Semrush and the upstream fork do not have.

**Layer 1, opportunities (rules, no LLM)**
- `RANK_GAP`: you rank 4-20, a competitor ranks 1-3, volume above a threshold.
- `UNDERCUT_RISK`: a competitor is below your price on SKUs behind your best keywords.
- `CONTENT_GAP`: competitors rank for a cluster you do not target.
- `AUDIT_BLOCKER`: an audit issue plausibly suppressing rank.
- `PRICE_ADVANTAGE`: you are below them where you already rank well, so margin is available.

**Layer 2, the memo (LLM, constrained)**
- Input is opportunity objects only, never raw pages.
- Every claim must cite an opportunity id; the number validator rejects anything absent from the input.
- Template fallback when the model drifts.
- Delivered in the weekly brief and as a Strategy page in the portal.

**Exit criteria**
- 0 unsupported numbers in 50 consecutive generations.
- Every sentence traces to an opportunity id.
- Validator rejection rate instrumented in PostHog.
- A shop owner can act on the memo without asking a question.

---

## Phase E - Packaging and billing (Week 9-10)

**Scope**
- Plans gain a product dimension: SEO, Price Watch, Bundle (ADR-030).
- Limits per plan: keywords tracked, backlink lookups, audit runs, competitor pages, catalogue rows.
- Both payment rails live (Stripe and Paystack).
- **Admin panel**: edit tenant profile, plan, status and limits, with an audit log (ADR-031).
- **Landing page**: one public page carrying the positioning line, the two products, the three prices and a single call to action.

**Exit criteria**
- A customer can buy SEO only, Price Watch only, or the bundle.
- Limits enforced at onboarding and at run time.
- MRR reported at list price, discounted MRR separated.
- The landing page states the positioning line, the three prices, and converts to signup without a sales call.

---

## Phase F - Real stores, real replies (Week 11-13)

**Scope**
- 5 businesses onboarded by hand, across both products.
- Weekly brief plus strategy memo sent personally.
- Instrument opens, clicks, replies.

**Exit criteria**
- 3 businesses using it weekly by choice.
- 1 names a price they would pay, with a number.
- Every "no" documented verbatim.

---

## Phase G - First 10 paying, then 50 (Week 14+)

**Scope**
- Self-serve signup for both products.
- Support under 2 hours per tenant per month.
- Second box or split workers when RAM exceeds 80% sustained.

**Exit criteria**
- 10 paying at list price, churn under 10%, COGS under 20% of revenue.
- At 50 tenants: churn under 8%, COGS under 15%, no outage over 1 hour in 60 days.

---

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| DataForSEO unfunded | **SEO product cannot ship** | Fund the $50 deposit, or accept a rank-only SEO product and rewrite the data layer to Serper |
| Keyword and backlink cost scales with tenants | COGS eats margin | Hard per-plan caps, 24 hour cache on keyword lookups, backlinks only on paid plans |
| Upstream hosts the same fork at $10/month | Price pressure on software alone | Compete on local pricing, local support, and the strategy layer they do not have |
| Two runtimes (Workers + VPS) | More to operate | Keep SEO on its native platform, do not duplicate auth before Phase E |
| Strategy memo produces generic advice | Destroys trust faster than no AI | Opportunity objects are mandatory inputs; validator rejects unsupported claims |

---

## Out of scope until Phase G

Invoicing, receipt OCR, booking, ERP, Laravel apps, Kubernetes, native mobile, a second SEO brand.
