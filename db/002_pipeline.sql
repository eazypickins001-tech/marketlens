-- MarketLens pipeline storage.
--
-- Deliberately text-keyed: the pipeline's natural identifiers are SKUs
-- ("sku:KDL-XM-BULB-1") and competitor URLs. db/001_init.sql is the eventual
-- normalised schema; this is the shape the running code actually produces.
--
-- Applied idempotently at store start-up, so there is no manual migration step.

CREATE TABLE IF NOT EXISTS price_observation (
  tenant_key          TEXT NOT NULL,
  competitor_item_id  TEXT NOT NULL,
  price               NUMERIC(14, 2) NOT NULL,
  currency            TEXT NOT NULL,
  in_stock            BOOLEAN NOT NULL DEFAULT true,
  title               TEXT,
  brand               TEXT,
  captured_at         TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_key, competitor_item_id, captured_at)
);

CREATE INDEX IF NOT EXISTS price_observation_series_idx
  ON price_observation (tenant_key, competitor_item_id, captured_at DESC);

CREATE TABLE IF NOT EXISTS match_decision (
  tenant_key          TEXT NOT NULL,
  catalogue_item_id   TEXT NOT NULL,
  competitor_item_id  TEXT NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('confirmed', 'rejected')),
  reason              TEXT,
  decided_at          TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_key, catalogue_item_id, competitor_item_id)
);

CREATE TABLE IF NOT EXISTS match_pending (
  tenant_key          TEXT NOT NULL,
  catalogue_item_id   TEXT NOT NULL,
  competitor_item_id  TEXT NOT NULL,
  label               TEXT NOT NULL,
  competitor          TEXT NOT NULL,
  tier                SMALLINT NOT NULL,
  method              TEXT NOT NULL,
  confidence          NUMERIC(4, 3) NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_key, catalogue_item_id, competitor_item_id)
);
