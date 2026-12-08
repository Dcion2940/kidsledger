-- Additive only. No reads or changes to legacy feature tables.
CREATE TABLE IF NOT EXISTS household_ledger_state (
  household_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS household_ledger_fx_quotes (
  id TEXT PRIMARY KEY,
  currency TEXT NOT NULL,
  requested_date TEXT NOT NULL,
  rate TEXT NOT NULL,
  rate_date TEXT NOT NULL,
  retrieved_at TEXT NOT NULL,
  source TEXT NOT NULL,
  evidence_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS household_fx_lookup ON household_ledger_fx_quotes(currency, requested_date, retrieved_at);
CREATE TABLE IF NOT EXISTS household_ledger_operations (
  household_id TEXT NOT NULL,
  operation_key TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  entry_ids TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(household_id, operation_key)
);
CREATE TABLE IF NOT EXISTS household_ledger_entries (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL,
  date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('EXPENSE','INCOME')),
  category TEXT NOT NULL,
  subcategory TEXT NOT NULL,
  memo TEXT NOT NULL,
  original_currency TEXT NOT NULL,
  original_minor INTEGER NOT NULL CHECK(original_minor > 0),
  twd_cents INTEGER NOT NULL CHECK(twd_cents > 0),
  fx_json TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS household_entries_date ON household_ledger_entries(household_id,date DESC,id DESC);
