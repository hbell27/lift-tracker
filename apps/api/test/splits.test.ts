import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { it, expect, onTestFinished } from "vitest";
import { config } from "../src/config.js";
import { openDatabase } from "../src/database.js";
import { createServer } from "../src/server.js";

async function setup(file = ":memory:") {
  const app = await createServer(
    config({ LOG_LEVEL: "silent", WEIGHT_UNIT: "kg" }, true),
    await openDatabase(file),
  );
  onTestFinished(async () => {
    await app.close();
  });
  return async (body?: object, status = 200, path = "splits") => {
    const response = await app.inject({
      url: "/api/v1/" + path,
      method: body ? "POST" : "GET",
      payload: body,
      headers: { host: "127.0.0.1:3000" },
    });
    expect(response.statusCode, response.body).toBe(status);
    return response.json();
  };
}

it("upgrades a populated archive without creating a Split or changing history when naming and renaming", async () => {
  const dir = mkdtempSync(join(tmpdir(), "split-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "archive.sqlite");
  copyFileSync(
    new URL("../migrations/001_exercise_archive.sql", import.meta.url),
    join(dir, "001_archive.sql"),
  );
  const old = await openDatabase(file, dir);
  const exercise = randomUUID(),
    entry = randomUUID();
  old.prepare("INSERT INTO exercises VALUES (?, 'Bench', 'bench')").run(exercise);
  old
    .prepare("INSERT INTO lift_entries VALUES (?,?,'2025-01-10',3,8,80000000)")
    .run(entry, exercise);
  old.close();
  const call = await setup(file);
  const history = () => call(undefined, 200, "exercises/" + exercise + "/entries");
  const before = await history();
  expect(before).toEqual({
    unit: "kg",
    entries: [{ id: entry, performanceDate: "2025-01-10", sets: 3, reps: 8, weight: 80 }],
  });
  expect(await call()).toEqual({ currentId: null, splits: [] });
  const { currentId: id } = await call({ action: "create", name: "  Push " });
  expect(await call()).toEqual({
    currentId: id,
    splits: [{ id, name: "Push", days: [{ id: expect.any(String), name: null, placements: [] }] }],
  });
  await call({ action: "rename", id, name: " Upper " });
  expect((await call()).splits[0].name).toBe("Upper");
  expect(await history()).toEqual(before);
});

it("skips taken names, rejects collisions and switches only to known Splits", async () => {
  const call = await setup();
  const { currentId: first } = await call({ action: "create", name: " Unnamed 1 " });
  await call({ action: "create", name: "unnamed 1" }, 409);
  const { currentId: second, splits } = await call({ action: "create", name: " " });
  expect(splits.map((s: { name: string }) => s.name)).toEqual(["Unnamed 1", "Unnamed 2"]);
  await call({ action: "rename", id: second, name: "UNNAMED 1" }, 409);
  await call({ action: "select", id: randomUUID() }, 404);
  expect((await call()).currentId).toBe(second);
  await call({ action: "select", id: first });
  await call({ action: "rename", id: second, name: "Lower" });
  expect((await call()).currentId).toBe(first);
});

it("places an Exercise inline on first edit and reorders and removes repeated placements by ID atomically", async () => {
  const call = await setup();
  await call({ action: "place", id: null, exercise: { id: randomUUID() } }, 404);
  expect(await call()).toEqual({ currentId: null, splits: [] });
  const first = await call({ action: "place", id: null, exercise: { name: "Bench Press" } });
  const id = first.currentId;
  expect(first.splits).toHaveLength(1);
  expect(first.splits[0].name).toBe("Unnamed 1");
  const rows = async () => (await call()).splits[0].days[0].placements;
  const [a] = await rows();
  expect(await call(undefined, 200, "exercises")).toEqual([
    { id: a.exerciseId, name: "Bench Press" },
  ]);
  await call({ action: "place", id, exercise: { id: a.exerciseId } });
  const [, b] = await rows();
  expect(b.exerciseId).toBe(a.exerciseId);
  expect(b.id).not.toBe(a.id);
  for (const order of [[a.id], [a.id, a.id], [b.id, randomUUID()]]) {
    await call({ action: "reorder", id, order }, 400);
    expect(await rows()).toEqual([a, b]);
  }
  await call({ action: "reorder", id, order: [b.id, a.id] });
  expect(await rows()).toEqual([b, a]);
  await call({ action: "remove", id, placementId: a.id });
  expect(await rows()).toEqual([b]);
});

it("duplicates independent days and rows, preserves shared history and replaces or clears the Current Split on deletion", async () => {
  const call = await setup();
  const original = await call({ action: "place", id: null, exercise: { name: "Row" } });
  const id = original.currentId;
  const day = original.splits[0].days[0];
  const row = day.placements[0];
  const path = "exercises/" + row.exerciseId + "/entries";
  const entry = await call({ sets: 2, reps: 6, weight: 40 }, 201, path);
  const copy = await call({ action: "duplicate", id });
  expect(copy.currentId).not.toBe(id);
  const other = copy.splits[1].days[0];
  expect(other.id).not.toBe(day.id);
  expect(other.placements[0].id).not.toBe(row.id);
  expect(other.placements[0].exerciseId).toBe(row.exerciseId);
  await call({ action: "remove", id, placementId: other.placements[0].id }, 404);
  await call({ action: "select", id });
  await call({ action: "delete", id, nextId: randomUUID() }, 404);
  await call({ action: "delete", id, nextId: copy.currentId });
  expect(await call()).toEqual({ currentId: copy.currentId, splits: [copy.splits[1]] });
  await call({ action: "delete", id: copy.currentId, nextId: null });
  expect(await call()).toEqual({ currentId: null, splits: [] });
  expect((await call(undefined, 200, path)).entries).toEqual([entry]);
});
