# Marketing

The code is a commodity. The marketing and the match graph are the business.

---

## 1. Positioning

> **"Competitive intelligence for e-commerce: what your market ranks for, what it charges, and what changed this week."**

The angle, stated once and used everywhere: Semrush is around $140/month. We are the affordable alternative, plus price tracking, built for African businesses.

Two products, one account:
- **SEO** at `seo.getajira.online` - keyword research, rank tracking, backlinks, site audit, AI visibility, competitor insights.
- **Price Watch** at `marketlens.getajira.online` - competitor prices, change detection, weekly brief.
- **Bundle** - both, plus a strategy memo that is grounded in both datasets.

Supporting lines:
- "Semrush costs more than your rent. This starts at $29."
- "Know what your competitors charge, and where you rank. Every Monday."
- "Set it up once. Approve the matches. Then it is an email and a strategy note."

**Two-buyer risk, resolved rather than argued.** An SEO buyer and a pricing buyer are different people. Selling the products separately is the answer; the bundle is for the owner who owns both problems, and the strategy memo is the only thing that needs both datasets.

---

## 2. Ideal customer profile

**Primary**
- Sells physical products online with a **visible catalogue** (50+ SKUs is ideal, 10 is acceptable)
- Has at least 3 real competitors selling similar items
- 3–50 staff; the owner still makes pricing decisions
- Already spends on ads or a web developer
- Africa tier 1 (see §4), English-speaking

**Anti-ICP (say no)**
- No catalogue or no competitors - nothing to compare
- Enterprises (procurement will kill you)
- Agencies wanting white-label (Phase 5)
- Anyone who asks "can it also do Instagram?"

---

## 3. Pricing (list price is fixed)

| Plan | SEO only | Price Watch only | **Bundle** |
|---|---|---|---|
| Starter | **$29/mo** - 1 project, 100 keywords | **$19/mo** - 5 rivals, 50 products | **$39/mo** |
| Growth | **$79/mo** - 3 projects, 500 keywords, backlinks | **$49/mo** - 20 rivals, 500 products | **$109/mo** |
| Agency | **$129/mo** - 10 projects, 2,000 keywords | **$99/mo** - 100 rivals, 2,000 products | **$199/mo** |
| Setup | **$49 one-off** | We import the catalogue and confirm the matches | Included |

**Why these numbers:** Semrush Pro is roughly $140/month, so a $29 SEO entry is a different conversation. The bundle is about 13-19% below the sum of the two, which rewards the combined strategy without making the separate plans look like a trap. See ADR-030 for the full reasoning.

**Never cut these numbers.** Discount in Africa via **time-boxed coupons**, never by lowering list price - see `docs/GROWTH-PLANS.md`.

| Code | Offer | Constraint |
|---|---|---|
| `FOUNDING10` | 30% off, lifetime | max 10 accounts, first cohort only |
| `AFRICA50` | 50% off first 3 months | Africa tier 1-2, expires in 90 days |
| `AGENCY20` | 20% recurring | partner accounts only |

Why this works: the anchors stay fixed, promos are reversible, and the **$49 setup fee** filters tyre-kickers and pays for the first hour of matching work.

---

## 4. Country scope

Country is a marketing field; what we actually support is **currency + payment rail**.

| Tier | Countries | Rails |
|---|---|---|
| 1 (launch) | Rwanda, Kenya, Nigeria, Ghana, South Africa | MTN MoMo, M-Pesa, Paystack/Flutterwave, PayFast, Stripe |
| 2 | Uganda, Tanzania, Zambia, Zimbabwe, Mauritius, Botswana, Namibia | MoMo, M-Pesa/Tigo, cards |
| 3 (watch) | Ethiopia, Malawi, Lesotho, Eswatini, Sierra Leone, Liberia, Gambia, Seychelles | cards only |
| Excluded (not English-first) | Egypt, Morocco, Algeria, Tunisia | - |

**Build for 6 currencies** (RWF, KES, NGN, GHS, ZAR, USD). Adding a country should be a row, not a release.

---

## 5. Channels, ranked

| # | Channel | How | Est. CAC | When |
|---|---|---|---|---|
| 1 | **Dogfood outreach** | Use Rank + Watch to build a real brief for a named store, send it unasked: "Here are your 3 competitors and where you sit." | ~$0 | Week 2 |
| 2 | **Marketplace seller communities** | Jumia/Konga/Shopify Africa seller groups. Post the free report, not the product | ~$0 | Week 3 |
| 3 | **Web agencies, rev-share** | 20–30% recurring to the agency that built the store | ~$4–6/mo | Week 4 |
| 4 | **Long-tail SEO on our own site** | "price of [product] in [city]" - use our own tool on ourselves | time | Week 5 |
| 5 | **Cold email** via OpenOutreach, paired with the free report | ~$0 + time | Week 8 |
| 6 | Product Hunt / HN | Only after 10 paying | - | Phase 5 |

**Channel 1 is not delegable.** If unsolicited outreach fails, nothing downstream works.

---

## 6. 30 / 60 / 90

**Days 0–30 - prove the brief is wanted**
- 50 personalised briefs to named stores.
- Target: 10 replies, 3 calls, 3 design partners.

**Days 31–60 - prove it's worth money**
- Convert design partners to $19 + $49 setup. Apply `FOUNDING10` where it unblocks.
- Sign 2 agencies on rev-share.
- Target: 3 paying.

**Days 61–90 - prove it repeats**
- 50 briefs/week. Target: 10 paying at list price.

---

## 7. Assets before Day 1

1. One-page site at `marketlens.ajira.online` - headline, sample brief image, price, one form.
2. A sample brief that looks like a real customer's (redacted).
3. A 20-second screen recording of a brief being read.
4. The unasked-brief email template (3 sentences + attachment).
5. Payment links for both rails. No checkout build in Phase 1.

---

## 8. Metrics

| Metric | Target |
|---|---|
| Brief → reply rate | > 15% |
| Reply → call | > 30% |
| Call → paying | > 25% |
| Catalogue handed over / call | > 50% |
| Match confirm completion (customer side) | > 80% within 24h |
| Weekly brief open rate | > 40% |
| Monthly churn | < 10% |
| Support minutes / tenant / month | < 15 |

**Match confirm completion is the leading indicator of everything.** If customers won't finish confirming, the moat never forms.

---

## 9. Objection handling

| They say | You say |
|---|---|
| "I check their site myself." | "Then you know today. You don't know last Monday, or when they'll change again." |
| "It's free on that other site." | "It is. And it won't read your catalogue or tell you what changed. That's the setup fee, then $19." |
| "I don't trust automated matching." | "Neither do we. Nothing alerts until you confirm the match once. You approve every pair." |
| "Too expensive." | "It's less than one restock you got wrong." |
| "Send me info." | "I already sent the brief. Did you see your position on line two?" |

---

## 10. The proof we need

After 90 days: **one paying customer quoting a specific decision the brief changed.** Without that sentence, every campaign starts from zero again.
