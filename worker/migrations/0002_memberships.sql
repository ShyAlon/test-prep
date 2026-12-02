CREATE TABLE memberships (
  uid TEXT PRIMARY KEY,
  trial_attempt_id TEXT,
  trial_started_at INTEGER,
  beta_activated_at INTEGER,
  offer_version TEXT,
  CHECK ((trial_attempt_id IS NULL) = (trial_started_at IS NULL)),
  CHECK ((beta_activated_at IS NULL) = (offer_version IS NULL))
);
