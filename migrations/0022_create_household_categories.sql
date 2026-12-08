CREATE TABLE IF NOT EXISTS household_ledger_categories (
  household_id TEXT PRIMARY KEY,
  catalog_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  write_token TEXT NOT NULL DEFAULT '',
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
