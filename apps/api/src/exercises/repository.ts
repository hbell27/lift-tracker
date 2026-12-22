import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { Exercise, Submission } from "@lift-tracker/contracts";
import { displayWeight, storedWeight, type WeightUnit } from "@lift-tracker/domain";

export function createExercise(db: Database.Database, name: string) {
  const id = randomUUID();
  const result = db
    .prepare(
      "INSERT INTO exercises (id,name,name_key) VALUES (?,?,?) ON CONFLICT(name_key) DO NOTHING",
    )
    .run(id, name, name.normalize("NFC").toLowerCase());
  return result.changes ? { id, name } : null;
}

export function archive(db: Database.Database, unit: WeightUnit) {
  const exercises = db.prepare<[], Exercise>("SELECT id,name FROM exercises ORDER BY name_key");

  const exists = db.prepare("SELECT 1 FROM exercises WHERE id=?");
  const sameDay = db.prepare(
    "SELECT 1 FROM lift_entries WHERE exercise_id=? AND performance_date=?",
  );
  const save = db.prepare(
    "INSERT INTO lift_entries (id,exercise_id,performance_date,sets,reps,weight_kg_millionths) VALUES (?,?,?,?,?,?)",
  );
  const history = db.prepare<
    [string],
    { id: string; performanceDate: string; sets: number; reps: number; weight: number }
  >(`
 SELECT id, performance_date AS performanceDate, sets, reps, weight_kg_millionths AS weight
 FROM lift_entries WHERE exercise_id=? ORDER BY performance_date DESC,id`);
  return {
    list: () => exercises.all(),
    create(name: string) {
      return createExercise(db, name);
    },
    history(id: string) {
      if (!exists.get(id)) return null;
      return {
        unit,
        entries: history
          .all(id)
          .map((row) => ({ ...row, weight: displayWeight(row.weight, unit) })),
      };
    },
    // Serialize the existence check and insertion across connections.
    submit: db.transaction((exerciseId: string, input: Submission, date: string) => {
      if (!exists.get(exerciseId)) return "missing" as const;
      if (sameDay.get(exerciseId, date) && input.confirmDate !== date) return "confirm" as const;
      const { sets, reps, weight } = input;
      const id = randomUUID();
      save.run(id, exerciseId, date, sets, reps, storedWeight(weight, unit));
      return { id, performanceDate: date, sets, reps, weight };
    }).immediate,
  };
}
