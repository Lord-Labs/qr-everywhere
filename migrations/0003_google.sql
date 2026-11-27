CREATE TABLE IF NOT EXISTS google_flows (
  state_hash TEXT PRIMARY KEY,
  verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  guest_owner TEXT,
  session_hash TEXT,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS google_flows_expires ON google_flows (expires);

CREATE TABLE IF NOT EXISTS google_identities (
  subject TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts (id) ON DELETE CASCADE,
  display_name TEXT NOT NULL
);
