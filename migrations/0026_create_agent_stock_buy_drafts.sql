-- Agent-created BUY records: immutable prepared payload + durable idempotency/audit.
CREATE TABLE IF NOT EXISTS agent_stock_buy_drafts (
 id TEXT PRIMARY KEY,
 actor_key_hash TEXT NOT NULL,
 operation_key TEXT NOT NULL,
 payload_hash TEXT NOT NULL,
 fingerprint TEXT NOT NULL,
 trade_json TEXT NOT NULL,
 source_text TEXT NOT NULL,
 separate_trade INTEGER NOT NULL DEFAULT 0,
 investment_id TEXT NOT NULL UNIQUE,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 committed_at INTEGER NOT NULL DEFAULT 0,
 UNIQUE(actor_key_hash, operation_key)
);
CREATE INDEX IF NOT EXISTS agent_stock_buy_fingerprint ON agent_stock_buy_drafts(fingerprint, committed_at);
