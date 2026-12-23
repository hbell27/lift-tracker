CREATE TABLE exercise_placements (
  id TEXT PRIMARY KEY,
  day_id TEXT NOT NULL REFERENCES split_days(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  position INTEGER NOT NULL CHECK(position >= 0),
  UNIQUE(day_id, position)
) STRICT;
