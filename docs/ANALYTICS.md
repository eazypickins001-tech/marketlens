# Analytics

PostHog Cloud, free tier, **internal only**. See ADR-012.

---

## 1. Hard rules

1. **Never send** a SKU, product title, price, competitor URL, domain, customer name, email, or tenant identifier to PostHog.
2. **Session replay is disabled** on catalogue, price, match-confirm and brief screens. A replay would record a third party's scraped commercial data.
3. **Never gate entitlements on a feature flag.** Plan limits live in Postgres. If PostHog is down, paying customers must keep working.
4. **Never self-host PostHog** — ClickHouse + Kafka + Redis + 8–16 GB RAM.
5. **Do not enable autocapture** on authenticated app pages. Explicit events only.
6. Disable IP capture (`person_profiles: 'identified_only'`, `disable_geoip`).

---

## 2. Event schema

Every event uses `tenant_hash` (salted hash), never a raw tenant id.

| Event | When | Properties |
|---|---|---|
| `signup_started` | Onboarding begun | `plan_intent`, `country`, `currency` |
| `catalogue_imported` | Import completes | `kind` (csv/shopify), `sku_count_bucket` (e.g. `1-50`), `duration_s` |
| `match_run_completed` | Matcher finishes | `auto_accepted`, `ambiguous`, `unmatched` (counts only) |
| `match_confirmed` / `match_rejected` | Customer acts on a pair | `tier`, `confidence_bucket` |
| `brief_sent` | Weekly brief dispatched | `modules` (rank/watch/both) |
| `brief_opened` | Email open (Resend webhook) | `modules` |
| `brief_clicked` | Link click | `section` (anchor, no URL) |
| `finding_generated` | Rules emit | `rule` (constant name), `severity` |
| `llm_narrative_requested` | Narrator called | `finding_count` |
| `llm_narrative_rejected` | Validator rejects | `reason` (missing_number/other) |
| `llm_narrative_fallback` | Template used | `reason` |
| `scrape_failed` | Fetcher fails | `error_class` (no URL) |
| `coupon_redeemed` | Coupon applied | `code`, `kind` |
| `subscription_changed` | Upgrade/downgrade/cancel | `from_plan`, `to_plan`, `reason_class` |

`sku_count_bucket` and `confidence_bucket` are buckets on purpose — exact values are commercially sensitive.

---

## 3. LLM observability — the metric that matters

Track per generation: `model`, `prompt_version`, latency, tokens, cost, and **whether the validator rejected**.

**Validator rejection rate is the health metric of the AI layer.** If it rises, the narrator is drifting from the facts — fix the prompt or the rules, never loosen the validator.

Alerts:
- Rejection rate > 5% over 24h → investigate.
- Fallback rate > 2% → investigate.
- Cost per brief above the Phase 1 baseline by 50% → investigate.

---

## 4. What PostHog is used for

| Use | Why |
|---|---|
| Funnel: signup → import → confirm → first brief | Finds where onboarding dies |
| Retention: weekly brief open → return | The actual product metric |
| Surveys: one question after 30 days | Replaces part of the skipped interview gate |
| Flags: UI experiments only | Never entitlements |
| LLM observability | Cost, latency, validator health |

---

## 5. Verification checklist (Phase 0)

- [ ] PostHog project created on **free** tier
- [ ] `disable_geoip` and `identified_only` profiles set
- [ ] Autocapture disabled
- [ ] Replay blocked via CSS class / config on app routes
- [ ] Network tab shows **no** product title, price, SKU or domain in payloads
- [ ] Entitlement check reads Postgres, not a flag
- [ ] Event list matches §2 exactly

---

## 6. Later: Umami

If agencies want white-label analytics for their clients: **Umami (MIT, 40.4k★)** is safe. **Plausible is AGPL-3.0 — excluded.** Not a v1 need; Phase 5 only.
