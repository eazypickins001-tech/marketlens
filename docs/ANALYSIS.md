# Analysis

Numbers marked **(verify)** are estimates or unverified list prices. Confirm before using them in a pricing decision.

---

## 1. Market

| Layer | Who serves it | Price | Gap |
|---|---|---|---|
| Enterprise SEO | Semrush, Ahrefs | $130–$500/mo **(verify)** | Priced for agencies and marketers |
| Cheap SEO | openseo.so (hosted), free self-host | $10/mo, or $0 + your time | No local support, no price data, generic |
| Price monitoring | Prisync, Price2Spy, Wachete | $50–$300/mo **(verify)** | Built for e-commerce catalogues, not small SMBs |
| Nothing | A shop owner in Kigali | — | **This is the gap** |

The gap is not software. The gap is **a person who will set it up, tell you what it means, and charge a price a 10-person business can approve without a meeting.**

---

## 2. Competitive reality (the uncomfortable part)

- `every-app/open-seo` is **MIT, 29,134 stars, 4,132 forks**, and upstream sells the hosted version at **$10/month**.
- `changedetection.io` is free and self-hostable for anyone.
- Therefore: **the software is worth approximately nothing as a differentiator.** Any competitor can clone our product this afternoon, and so can a customer.

What we actually sell is:

| Asset | Defensible? | Why |
|---|---|---|
| The code | **No** | MIT, 4,132 public forks |
| Price/traffic history we accumulate | **Partly** | It compounds; leaving means losing the timeline |
| One dashboard for rank + price | **Partly** | Integration is work, but copyable |
| Local presence, language, timezone, payment | **Yes** | Hard to replicate remotely |
| Done-for-you setup | **Yes** | Requires a human in the market |

**Conclusion: this is a distribution and service business wearing a software costume.** Plan accordingly — that is also why the marketing plan is longer than the roadmap.

---

## 3. Unit economics

Assumptions: 20 keywords tracked daily, 1 competitor set, weekly digest, 1 tenant.

| Cost line | Per tenant / month | Notes |
|---|---|---|
| VPS share | $0.70 | $7 VPS ÷ 10 tenants |
| Rank data (20 kw × 30 days = 600 SERP) | $0.36–$0.60 | DataForSEO standard $0.60/1k, or Serper $1/1k |
| LLM narration | $0.30–$1.00 | One digest per week, small prompt |
| Email | ~$0 | Resend free 3,000/mo |
| Storage | ~$0 | R2 free tier |
| **Total COGS** | **~$1.50–$2.50** | |
| **At $19/mo** | **~87% gross margin** | |

**The real cost is support.** One hour of your time at $20/hour is more than the $19 subscription.
At $19/mo, support must stay **under 15 minutes per tenant per month**, or the product is losing money while looking profitable. This is the single most important operating constraint in the business.

---

## 4. Where the money actually goes wrong

1. **Free-tier tenants who never convert** — each one still costs rank checks.
2. **One heavy tenant** tracking 2,000 keywords — $1.20–2.00/mo of data against a $19 plan is survivable; 20 such tenants at $9 is not. Cap keywords per plan, hard.
3. **Support**, as above.

---

## 5. Top risks

| # | Risk | Impact | Mitigation | Cost |
|---|---|---|---|---|
| 1 | Upstream (openseo.so) adds price monitoring or localisation | High — kills differentiation | Compete on service and market, not features; own the customer relationship | $0 |
| 2 | Scraped-SERP legality (Google ToS, regional data law) | High — product shutdown | Use a compliant provider (Bright Data has a compliance posture), keep a paper trail, avoid reselling raw SERP data | $0–$1.50/1k |
| 3 | Payment rails — Rwandan SMBs prefer MoMo; card penetration low | High — can't collect | Stripe for cards + a local collection method; consider invoicing manually for the first 10 | $0–small |
| 4 | Single VPS failure | Medium | Daily off-box Postgres dump to R2; 15-minute restore runbook | $0 |
| 5 | One customer's scrape target blocks us | Medium — looks like our bug | Alert admin not customer; per-target backoff; expect 5% failure | $0 |
| 6 | DataForSEO $50 minimum deposit | Low — cash flow | Serper free credits cover Phase 1–2 | $0 then $50 once |
| 7 | Support creep | High — destroys margin | Self-serve onboarding, digest must answer without a call | time |
| 8 | You build Watch/ERP/WhatsApp before Rank sells | Fatal — classic | Kill criteria in DEFINITION-OF-DONE | $0 |

---

## 6. The one assumption that must be true

> **An SMB owner will pay $19/month for a weekly report telling them their rank and their competitor's price, rather than using a free tool.**

Phase 2 exists solely to test this. If a design partner won't name a price, the business is a hobby.

---

## 7. Verdict

- As a **generic global SEO SaaS**: no. The market is saturated and the software is free.
- As a **local, service-led, bundled rank + price report for East African SMBs**: yes, plausibly — *if* you personally sell the first 10 and keep support under 15 minutes.
- The weak link is not the code, the server, or the data provider. It is **whether you enjoy selling to shop owners.** Decide that before Phase 1.
