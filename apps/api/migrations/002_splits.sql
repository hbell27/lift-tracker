CREATE TABLE splits (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(trim(name)) > 0),
  name_key TEXT NOT NULL UNIQUE
) STRICT;

CREATE TABLE split_days (
  id TEXT PRIMARY KEY,
  split_id TEXT NOT NULL REFERENCES splits(id) ON DELETE CASCADE,
  name TEXT,
  position INTEGER NOT NULL CHECK(position >= 0),
  UNIQUE(split_id, position)
) STRICT;

CREATE TABLE current_split (
  singleton INTEGER PRIMARY KEY CHECK(singleton = 1),
  split_id TEXT NOT NULL REFERENCES splits(id) ON DELETE CASCADE
) STRICT;
