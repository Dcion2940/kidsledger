-- Website sessions are independent of Google API access-token lifetimes.
CREATE TABLE IF NOT EXISTS website_sessions (
 token_hash TEXT PRIMARY KEY,
 member_email TEXT NOT NULL, display_name TEXT NOT NULL, picture TEXT NOT NULL DEFAULT '',
 device_name TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 unlocked_at INTEGER NOT NULL DEFAULT 0, last_seen_at INTEGER NOT NULL,
 trusted INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 1,
 verified_method TEXT NOT NULL DEFAULT '',
 idle_ms INTEGER NOT NULL DEFAULT 600000, revoked_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS website_sessions_member ON website_sessions(member_email,expires_at);
CREATE TABLE IF NOT EXISTS website_auth_attempts (
 key_hash TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS website_oauth_states (
 state_hash TEXT PRIMARY KEY, session_hash TEXT NOT NULL, member_email TEXT NOT NULL,
 return_to TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER NOT NULL DEFAULT 0
);
