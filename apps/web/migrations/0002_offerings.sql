-- What readers offered to others about a sentence. Nobody but the author sees one until it is welcomed.
CREATE TABLE offerings (
  id          TEXT PRIMARY KEY,             -- made from the key only the reader's device has
  chapter     INTEGER,                      -- one of these two says where it is
  day         TEXT,
  at          TEXT NOT NULL,                -- the sentences, as JSON
  about       TEXT NOT NULL,                -- their words, for the author to read beside it
  words       TEXT NOT NULL,
  name        TEXT NOT NULL,
  sign        TEXT NOT NULL,
  state       TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'welcome', 'declined')),
  offered_at  INTEGER NOT NULL,
  told_at     INTEGER,                      -- when the author's bell rang
  reported_at INTEGER,
  report_told_at INTEGER                    -- when the author's bell rang about that
);
CREATE INDEX offerings_by_chapter ON offerings (chapter, state);
CREATE INDEX offerings_by_day ON offerings (day, state);
