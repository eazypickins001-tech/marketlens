# Marketing

The code is a commodity. The marketing and the match graph are the business.

---

## 1. Positioning

> **"Competitive intelligence for e-commerce: what your market ranks for, what it charges, and what changed this week."**

Not "SEO tool". Not "price tracker". **One weekly brief for one buyer.**

Supporting lines:
- "Know what your competitors charge, and where you rank. Every Monday."
- "Semrush costs more than your website. This costs less than a restock."
- "We set it up for you. You approve the matches once. Then it's an email."

**Two-buyer risk and our answer:** agencies care about rankings, pricing managers care about prices. We sell to **the owner of a small e-commerce business**, who owns both. If a prospect has two separate people for these, they are the wrong customer — not a reason to split the product.

---

## 2. Ideal customer profile

**Primary**
- Sells physical products online with a **visible catalogue** (50+ SKUs is ideal, 10 is acceptable)
- Has at least 3 real competitors selling similar items
- 3–50 staff; the owner still makes pricing decisions
- Already spends on ads or a web developer
- Africa tier 1 (see §4), English-speaking

**Anti-ICP (say no)**
- No catalogue or no competitors — nothing to compare
- Enterprises (procurement will kill you)
- Agencies wanting white-label (Phase 5)
- Anyone who asks "can it also do Instagram?"

---

## 3. Pricing (list price is fixed)

| Plan | Price | Includes |
|---|---|---|
| Free report (one-off) | $0 | One competitor snapshot, no account |
| Starter | **$19/mo** | 20 keywords, 50 SKUs matched, 5 competitors, weekly brief |
| Growth | **$49/mo** | 100 keywords, 500 SKUs, 20 competitors, price alerts |
| Agency | **$99/mo** | 5 stores, white-label brief |
| Setup | **$49 one-off** | We import the catalogue and confirm the matches |

**Never cut these numbers.** Discount in Africa via **time-boxed coupons**, never by lowering list price — see `docs/GROWTH-PLANS.md`.

| Code | Offer | Constraint |
|---|---|---|
| `FOUNDING10` | 30% off, lifetime | max 10 accounts, first cohort only |
| `AFRICA50` | 50% off first 3 months | Africa tier 1–2, expires in 90 days |
| `AGENCY20` | 20% recurring | partner accounts only |

Why this works: the anchor stays at $19, promos are reversible, and the **$49 setup fee** filters tyre-kickers and pays for your first hour of matching work.

---

## 4. Country scope

Country is a marketing field; what we actually support is **currency + payment rail**.

| Tier | Countries | Rails |
|---|---|---|
| 1 (launch) | Rwanda, Kenya, Nigeria, Ghana, South Africa | MTN MoMo, M-Pesa, Paystack/Flutterwave, PayFast, Stripe |
| 2 | Uganda, Tanzania, Zambia, Zimbabwe, Mauritius, Botswana, Namibia | MoMo, M-Pesa/Tigo, cards |
| 3 (watch) | Ethiopia, Malawi, Lesotho, Eswatini, Sierra Leone, Liberia, Gambia, Seychelles | cards only |
| Excluded (not English-first) | Egypt, Morocco, Algeria, Tunisia | — |

**Build for 6 currencies** (RWF, KES, NGN, GHS, ZAR, USD). Adding a country should be a row, not a release.

---

## 5. Channels, ranked

| # | Channel | How | Est. CAC | When |
|---|---|---|---|---|
| 1 | **Dogfood outreach** | Use Rank + Watch to build a real brief for a named store, send it unasked: "Here are your 3 competitors and where you sit." | ~$0 | Week 2 |
| 2 | **Marketplace seller communities** | Jumia/Konga/Shopify Africa seller groups. Post the free report, not the product | ~$0 | Week 3 |
| 3 | **Web agencies, rev-share** | 20–30% recurring to the agency that built the store | ~$4–6/mo | Week 4 |
| 4 | **Long-tail SEO on our own site** | "price of [product] in [city]" — use our own tool on ourselves | time | Week 5 |
| 5 | **Cold email** via OpenOutreach, paired with the free report | ~$0 + time | Week 8 |
| 6 | Product Hunt / HN | Only after 10 paying | — | Phase 5 |

**Channel 1 is not delegable.** If unsolicited outreach fails, nothing downstream works.

---

## 6. 30 / 60 / 90

**Days 0–30 — prove the brief is wanted**
- 50 personalised briefs to named stores.
- Target: 10 replies, 3 calls, 3 design partners.

**Days 31–60 — prove it's worth money**
- Convert design partners to $19 + $49 setup. Apply `FOUNDING10` where it unblocks.
- Sign 2 agencies on rev-share.
- Target: 3 paying.

**Days 61–90 — prove it repeats**
- 50 briefs/week. Target: 10 paying at list price.

---

## 7. Assets before Day 1

1. One-page site at `marketlens.ajira.online` — headline, sample brief image, price, one form.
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
