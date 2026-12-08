-- Receipt audit and bounded AI usage, isolated from all legacy modules.
CREATE TABLE IF NOT EXISTS household_ledger_receipts (
  household_id TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  image_hash TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(household_id,batch_id),
  UNIQUE(household_id,image_hash)
);
CREATE TABLE IF NOT EXISTS household_ledger_ai_usage (
  household_id TEXT NOT NULL,
  member_email TEXT NOT NULL,
  day TEXT NOT NULL,
  attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 20),
  PRIMARY KEY(household_id,member_email,day)
);
