CREATE TABLE IF NOT EXISTS codes (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('link', 'file', 'contact')),
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS codes_owner_updated ON codes (owner, updated_at DESC);

CREATE TABLE IF NOT EXISTS file_chunks (
  code_id TEXT NOT NULL REFERENCES codes (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (code_id, position)
);

CREATE TABLE IF NOT EXISTS scans (
  code_id TEXT NOT NULL REFERENCES codes (id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (code_id, day)
);
