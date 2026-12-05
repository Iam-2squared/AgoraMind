CREATE TABLE IF NOT EXISTS daily_runs (
  day TEXT PRIMARY KEY,
  started_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running','done','failed')),
  result_json TEXT
);
