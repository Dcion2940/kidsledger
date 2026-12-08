-- Confirmed receipt classifications only; isolated by household, no external model training.
CREATE TABLE IF NOT EXISTS household_ledger_item_choices (
  household_id TEXT NOT NULL,
  entry_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT NOT NULL,
  confirmed_at TEXT NOT NULL,
  PRIMARY KEY (household_id, entry_id)
);
CREATE INDEX IF NOT EXISTS household_item_choice_lookup
  ON household_ledger_item_choices(household_id,item_key,confirmed_at DESC);
