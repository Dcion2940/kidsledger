-- Preserve the already-applied 0026; widen its audit table to both record directions.
ALTER TABLE agent_stock_buy_drafts RENAME TO agent_stock_trade_drafts;
ALTER TABLE agent_stock_trade_drafts ADD COLUMN execution_json TEXT NOT NULL DEFAULT '{}';
-- Every investment mutation, including the existing website, invalidates stale write snapshots.
CREATE TABLE IF NOT EXISTS agent_stock_recording_state(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO agent_stock_recording_state(id,revision) VALUES(1,0);
CREATE TRIGGER agent_stock_revision_insert AFTER INSERT ON investments BEGIN UPDATE agent_stock_recording_state SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER agent_stock_revision_update AFTER UPDATE ON investments BEGIN UPDATE agent_stock_recording_state SET revision=revision+1 WHERE id=1; END;
CREATE TRIGGER agent_stock_revision_delete AFTER DELETE ON investments BEGIN UPDATE agent_stock_recording_state SET revision=revision+1 WHERE id=1; END;
