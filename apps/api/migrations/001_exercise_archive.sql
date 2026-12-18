CREATE TABLE exercises (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  name_key TEXT NOT NULL UNIQUE
) STRICT;

CREATE TABLE lift_entries (
  id TEXT PRIMARY KEY,
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  performance_date TEXT NOT NULL CHECK (
    length(performance_date) = 10 AND date(performance_date, '+0 days') IS performance_date
  ),
  sets INTEGER NOT NULL CHECK (sets > 0),
  reps INTEGER NOT NULL CHECK (reps > 0),
  weight_kg_millionths INTEGER NOT NULL CHECK (weight_kg_millionths >= 0)
) STRICT;

CREATE INDEX exercise_history
  ON lift_entries (exercise_id, performance_date DESC, id);
