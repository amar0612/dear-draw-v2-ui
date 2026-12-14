-- D1 schema for the Dear Draw push worker. Apply with:
--   npx wrangler d1 execute dear-draw-push --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  topics TEXT NOT NULL,            -- ",nl-dear-1pm,nl-dear-8pm,"
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- One row per published draw: who has been notified so far.
CREATE TABLE IF NOT EXISTS jobs (
  draw_id TEXT PRIMARY KEY,
  definition_id TEXT NOT NULL,
  payload TEXT NOT NULL,           -- JSON notification (no numbers)
  cursor INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_open ON jobs (done, created_at);
