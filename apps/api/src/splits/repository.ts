import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { SplitChange, SplitState } from "@lift-tracker/contracts";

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
  function read(): SplitState {
    return {
      currentId: current.get()?.id ?? null,
      splits: splits
        .all()
        .map((split) => ({
          ...split,
          days: days.all(split.id).map((day) => ({ ...day, placements: [] })),
        })),
    };
  }
  function select(id: string) {
    db.prepare("INSERT OR REPLACE INTO current_split VALUES (1,?)").run(id);
  }
  function change(input: SplitChange) {
    if ("id" in input && !db.prepare("SELECT 1 FROM splits WHERE id=?").get(input.id))
      throw new SplitError(404, "SPLIT_NOT_FOUND", "Split not found.");
    if (input.action === "select") {
      select(input.id);
      return read();
    }
    const taken = db.prepare("SELECT 1 FROM splits WHERE name_key=? AND id<>?");
    const except = input.action === "rename" ? input.id : "";
    let name = input.name;
    if (!name) {
      let i = 1;
      while (taken.get("unnamed " + i, except)) i++;
      name = "Unnamed " + i;
    }
    const key = name.normalize("NFC").toLowerCase();
    if (taken.get(key, except))
      throw new SplitError(409, "DUPLICATE_SPLIT", "A split with that name already exists.");
    if (input.action === "create") {
      const id = randomUUID();
      db.prepare("INSERT INTO splits VALUES (?,?,?)").run(id, name, key);
      db.prepare("INSERT INTO split_days VALUES (?,?,NULL,0)").run(randomUUID(), id);
      select(id);
    } else {
      db.prepare("UPDATE splits SET name=?,name_key=? WHERE id=?").run(name, key, input.id);
    }
    return read();
  }
  return { read: db.transaction(read), change: db.transaction(change).immediate };
}
