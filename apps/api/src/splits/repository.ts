import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { SplitChange, SplitState } from "@lift-tracker/contracts";

import { createExercise } from "../exercises/repository.js";

export class SplitError extends Error {
  constructor(
    readonly status: 404 | 409 | 400,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
export function splitStore(db: Database.Database) {
  const splits = db.prepare<[], { id: string; name: string }>(
    "SELECT id,name FROM splits ORDER BY name_key",
  );
  const days = db.prepare<[string], { id: string; name: string | null }>(
    "SELECT id,name FROM split_days WHERE split_id=? ORDER BY position",
  );
  const current = db.prepare<[], { id: string }>("SELECT split_id AS id FROM current_split");
  const placements = db.prepare<[string], { id: string; exerciseId: string }>(
    "SELECT id,exercise_id AS exerciseId FROM exercise_placements WHERE day_id=? ORDER BY position",
  );
  function read(): SplitState {
    return {
      currentId: current.get()?.id ?? null,
      splits: splits.all().map((split) => ({
        ...split,
        days: days.all(split.id).map((day) => ({ ...day, placements: placements.all(day.id) })),
      })),
    };
  }
  function select(id: string) {
    db.prepare("INSERT OR REPLACE INTO current_split VALUES (1,?)").run(id);
  }
  function change(input: SplitChange) {
    if ("id" in input && input.id && !db.prepare("SELECT 1 FROM splits WHERE id=?").get(input.id))
      throw new SplitError(404, "SPLIT_NOT_FOUND", "Split not found.");
    if (input.action === "select") {
      select(input.id);
      return read();
    }
    if (input.action === "delete") {
      if (
        input.nextId &&
        (input.nextId === input.id ||
          !db.prepare("SELECT 1 FROM splits WHERE id=?").get(input.nextId))
      )
        throw new SplitError(404, "SPLIT_NOT_FOUND", "Replacement split not found.");
      if (current.get()?.id === input.id && input.nextId) select(input.nextId);
      db.prepare("DELETE FROM splits WHERE id=?").run(input.id);
      return read();
    }
    if (input.action === "duplicate") {
      create("", input.id);
      return read();
    }
    if (input.action === "place") {
      const id = input.id ?? create("");
      const day = days.get(id)!;
      let exerciseId: string;
      if ("name" in input.exercise) {
        const exercise = createExercise(db, input.exercise.name);
        if (!exercise)
          throw new SplitError(
            409,
            "DUPLICATE_EXERCISE",
            "An exercise with that name already exists.",
          );
        exerciseId = exercise.id;
      } else {
        exerciseId = input.exercise.id;
        if (!db.prepare("SELECT 1 FROM exercises WHERE id=?").get(exerciseId))
          throw new SplitError(404, "EXERCISE_NOT_FOUND", "Exercise not found.");
      }
      db.prepare(
        "INSERT INTO exercise_placements SELECT ?,?,?,COALESCE(MAX(position)+1,0) FROM exercise_placements WHERE day_id=?",
      ).run(randomUUID(), day.id, exerciseId, day.id);
      return read();
    }
    if (input.action === "remove") {
      const result = db
        .prepare("DELETE FROM exercise_placements WHERE id=? AND day_id=?")
        .run(input.placementId, days.get(input.id)!.id);
      if (!result.changes) throw new SplitError(404, "PLACEMENT_NOT_FOUND", "Placement not found.");
      return read();
    }
    if (input.action === "reorder") {
      const day = days.get(input.id)!;
      const ids = new Set(placements.all(day.id).map((row) => row.id));
      if (input.order.length !== ids.size || !input.order.every((id) => ids.delete(id)))
        throw new SplitError(400, "INVALID_ORDER", "Include each placement exactly once.");
      // Free the target positions before applying the permutation.
      db.prepare(
        "UPDATE exercise_placements SET position=position+(SELECT COALESCE(MAX(position),0)+1 FROM exercise_placements WHERE day_id=?) WHERE day_id=?",
      ).run(day.id, day.id);
      const move = db.prepare("UPDATE exercise_placements SET position=? WHERE id=?");
      input.order.forEach((id, index) => move.run(index, id));
      return read();
    }
    if (input.action === "create") create(input.name);
    else {
      const { name, key } = uniqueName(input.name, input.id);
      db.prepare("UPDATE splits SET name=?,name_key=? WHERE id=?").run(name, key, input.id);
    }
    return read();
  }
  function uniqueName(requested: string, except = "") {
    const taken = db.prepare("SELECT 1 FROM splits WHERE name_key=? AND id<>?");
    let name = requested;
    if (!name) {
      let i = 1;
      while (taken.get("unnamed " + i, except)) i++;
      name = "Unnamed " + i;
    }
    const key = name.normalize("NFC").toLowerCase();
    if (taken.get(key, except))
      throw new SplitError(409, "DUPLICATE_SPLIT", "A split with that name already exists.");
    return { name, key };
  }
  function create(requested: string, source?: string) {
    const { name, key } = uniqueName(requested);
    const id = randomUUID();
    db.prepare("INSERT INTO splits VALUES (?,?,?)").run(id, name, key);
    const structure = source ? days.all(source) : [{ id: null, name: null }];
    structure.forEach((day, index) => {
      const dayId = randomUUID();
      db.prepare("INSERT INTO split_days VALUES (?,?,?,?)").run(dayId, id, day.name, index);
      if (day.id)
        placements.all(day.id).forEach((row, position) => {
          db.prepare("INSERT INTO exercise_placements VALUES (?,?,?,?)").run(
            randomUUID(),
            dayId,
            row.exerciseId,
            position,
          );
        });
    });
    select(id);
    return id;
  }
  return { read: db.transaction(read), change: db.transaction(change).immediate };
}
