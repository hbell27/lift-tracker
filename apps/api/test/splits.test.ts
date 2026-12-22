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
