CREATE TABLE explanations (
  hash TEXT PRIMARY KEY,
  answer TEXT,
  model TEXT,
  created_at INTEGER,
  lease TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE explanation_usage (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL
);
