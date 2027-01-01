CREATE TABLE short_links (
  slug            TEXT PRIMARY KEY,
  url             TEXT NOT NULL,
  title           TEXT,
  description     TEXT,
  image_url       TEXT,
  og_source_url   TEXT,
  created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at      INTEGER NOT NULL DEFAULT (unixepoch())
);
