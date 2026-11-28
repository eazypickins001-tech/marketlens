-- MarketLens facts schema.
-- Every row here is a fact: deterministic, timestamped, replayable.
-- Nothing in these tables is produced by an LLM. See ADR-010.

CREATE TABLE IF NOT EXISTS tenant (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  country       TEXT NOT NULL,
  currency      TEXT NOT NULL,
  plan          TEXT NOT NULL DEFAULT 'starter',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS competitor (
  id            BIGSERIAL PRIMARY KEY,
  tenant_id     BIGINT NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  homepage      TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS catalogue_item (
  id             BIGSERIAL PRIMARY KEY,
  tenant_id      BIGINT NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
  sku            TEXT,
  gtin           TEXT,
  brand          TEXT NOT NULL DEFAULT '',
  title          TEXT NOT NULL,
  title_norm     TEXT NOT NULL,
  pack_size      TEXT,
  price          NUMERIC(14, 2) NOT NULL,
  currency       TEXT NOT NULL,
  url            TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS catalogue_item_norm_idx ON catalogue_item (tenant_id, title_norm);

CREATE TABLE IF NOT EXISTS competitor_item (
  id             BIGSERIAL PRIMARY KEY,
  tenant_id      BIGINT NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
  competitor_id  BIGINT NOT NULL REFERENCES competitor(id) ON DELETE CASCADE,
  url            TEXT NOT NULL,
  brand          TEXT,
  title          TEXT NOT NULL,
  title_norm     TEXT NOT NULL,
  pack_size      TEXT,
  currency       TEXT NOT NULL,
  first_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  stale          BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (tenant_id, competitor_id, url)
);
CREATE INDEX IF NOT EXISTS competitor_item_norm_idx ON competitor_item (tenant_id, title_norm);

-- A match is the moat. It is never auto-accepted at tier 3.
CREATE TABLE IF NOT EXISTS match (
  id                  BIGSERIAL PRIMARY KEY,
  tenant_id           BIGINT NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
  catalogue_item_id   BIGINT NOT NULL REFERENCES catalogue_item(id) ON DELETE CASCADE,
  competitor_item_id  BIGINT NOT NULL REFERENCES competitor_item(id) ON DELETE CASCADE,
  tier                SMALLINT NOT NULL CHECK (tier BETWEEN 1 AND 4),
  method              TEXT NOT NULL,
  confidence          NUMERIC(4, 3) NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('auto', 'pending', 'confirmed', 'rejected')),
  confirmed_by        TEXT,
  confirmed_at        TIMESTAMPTZ,
  rejected_reason     TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, catalogue_item_id, competitor_item_id)
);
CREATE INDEX IF NOT EXISTS match_status_idx ON match (tenant_id, status);

CREATE TABLE IF NOT EXISTS price_history (
  id                  BIGSERIAL PRIMARY KEY,
  tenant_id           BIGINT NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
  competitor_item_id  BIGINT NOT NULL REFERENCES competitor_item(id) ON DELETE CASCADE,
  price               NUMERIC(14, 2) NOT NULL,
  currency            TEXT NOT NULL,
  in_stock            BOOLEAN NOT NULL DEFAULT true,
  captured_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (competitor_item_id, captured_at)
);
CREATE INDEX IF NOT EXISTS price_history_series_idx
  ON price_history (competitor_item_id, captured_at DESC);

CREATE TABLE IF NOT EXISTS serp_position (
  id            BIGSERIAL PRIMARY KEY,
  tenant_id     BIGINT NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
  keyword       TEXT NOT NULL,
  engine        TEXT NOT NULL DEFAULT 'google',
  url           TEXT NOT NULL,
  position      INTEGER NOT NULL,
  captured_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, keyword, engine, url, captured_at)
);

-- Findings are produced by deterministic rules only. narrative_id points at
-- the generated prose, never the other way round.
CREATE TABLE IF NOT EXISTS finding (
  id            BIGSERIAL PRIMARY KEY,
  tenant_id     BIGINT NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
  type          TEXT NOT NULL,
  subject_id    BIGINT NOT NULL,
  old_value     NUMERIC(14, 2),
  new_value     NUMERIC(14, 2),
  delta         NUMERIC(14, 2),
  unit          TEXT NOT NULL CHECK (unit IN ('price', 'position', 'count')),
  source_url    TEXT,
  confidence    NUMERIC(4, 3) NOT NULL,
  rule_version  TEXT NOT NULL,
  captured_at   TIMESTAMPTZ NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, type, subject_id, captured_at)
);
CREATE INDEX IF NOT EXISTS finding_tenant_idx ON finding (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS brief (
  id             BIGSERIAL PRIMARY KEY,
  tenant_id      BIGINT NOT NULL REFERENCES tenant(id) ON DELETE CASCADE,
  period_start   DATE NOT NULL,
  finding_ids    BIGINT[] NOT NULL DEFAULT '{}',
  narrative      TEXT,
  source         TEXT NOT NULL CHECK (source IN ('llm', 'template', 'none')),
  llm_model      TEXT,
  prompt_version TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, period_start)
);
