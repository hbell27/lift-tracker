import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import Database from "better-sqlite3";
import { it, expect, onTestFinished } from "vitest";
import { performanceDate, storedWeight, displayWeight } from "@lift-tracker/domain";
import { config } from "../src/config.js";
import { openDatabase } from "../src/database.js";
import { createServer } from "../src/server.js";

const lift = { sets: 3, reps: 8, weight: 80 };
async function setup(unit = "kg", file = ":memory:") {
  const db = await openDatabase(file);
  const app = await createServer(config({ LOG_LEVEL: "silent", WEIGHT_UNIT: unit }, true), db);
  onTestFinished(async () => {
    await app.close();
  });
  const call = (path = "", payload?: object) =>
    app.inject({
      url: "/api/v1/exercises" + path,
      method: payload ? "POST" : "GET",
      headers: { host: "127.0.0.1:3000" },
      payload,
    });
  const create = async (name: string) => {
    const response = await call("", { name });
    expect(response.statusCode).toBe(201);
    return "/" + response.json().id + "/entries";
  };
  return { db, app, call, create };
}
it("uses the local calendar at midnight and rounds once at each unit boundary", () => {
  expect(performanceDate(new Date(2026, 0, 1, 0, 1))).toBe("2026-01-01");
  expect(performanceDate(new Date(2025, 11, 31, 23, 59))).toBe("2025-12-31");
  expect(storedWeight(100, "lb")).toBe(45359237);
  expect(displayWeight(45359237, "kg")).toBe(45.359);
  expect(displayWeight(storedWeight(0.001, "lb"), "lb")).toBe(0.001);
  expect(() => config({ WEIGHT_UNIT: "oz" }, true)).toThrow();
});

it("normalizes names and rejects invalid or unknown submissions without writing history", async () => {
  const { call, create } = await setup();
  const path = await create("  Bench Press ");
  expect((await call()).json()).toEqual([{ name: "Bench Press", id: expect.any(String) }]);
  expect((await call("", { name: "BENCH press" })).statusCode).toBe(409);
  expect((await call("", { name: "  " })).statusCode).toBe(400);
  for (const bad of [
    { sets: 0 },
    { sets: 1.2 },
    { reps: -1 },
    { reps: 0.5 },
    { weight: -1 },
    { weight: 1.2345 },
    { unit: "lb" },
    { performanceDate: "2020-02-02" },
  ]) {
    const result = await call(path, { ...lift, ...bad });
    expect(result.statusCode).toBe(400);
    expect(result.json().error.code).toBe("INVALID_REQUEST");
  }
  for (const body of [undefined, lift]) {
    const result = await call("/" + randomUUID() + "/entries", body);
    expect(result.statusCode).toBe(404);
    expect(result.json().error.code).toBe("EXERCISE_NOT_FOUND");
  }
  expect((await call(path)).json().entries).toEqual([]);
  expect((await call(path, { sets: 1, reps: 1, weight: 0 })).statusCode).toBe(201);
});

it("serializes concurrent submissions, confirms repeats and orders history per exercise", async () => {
  const { call, create, db } = await setup();
  const path = await create("Squat");
  const other = await create("Row");
  const attempts = await Promise.all([call(path, lift), call(path, lift)]);
  expect(attempts.map((r) => r.statusCode).sort()).toEqual([201, 409]);
  const first = attempts.find((r) => r.statusCode === 201)!.json();
  const date = performanceDate(new Date());
  expect(first.performanceDate).toBe(date);
  const conflict = attempts.find((r) => r.statusCode === 409)!.json().error;
  expect(conflict.confirmDate).toBe(date);
  expect((await call(path, { ...lift, confirmDate: "2001-01-01" })).statusCode).toBe(409);
  expect((await call(path)).json().entries).toHaveLength(1);
  const second = (await call(path, { ...lift, confirmDate: date })).json();
  expect(second.id).not.toBe(first.id);
  db.prepare("INSERT INTO lift_entries VALUES (?,?,'2000-01-01',1,1,0)").run(
    randomUUID(),
    path.split("/")[1],
  );
  const entries = (await call(path)).json().entries;
  expect(entries).toHaveLength(3);
  expect(entries.slice(0, 2)).toEqual([first, second].sort((a, b) => a.id.localeCompare(b.id)));
  expect(entries[2].performanceDate).toBe("2000-01-01");
  expect((await call(other)).json().entries).toEqual([]);
  expect((await call(other, lift)).statusCode).toBe(201);
});

it("upgrades an empty PR #1 file and preserves kilograms across a restart and unit change", async () => {
  const dir = mkdtempSync(join(tmpdir(), "lift-upgrade-"));
  const file = join(dir, "upgrade.sqlite");
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  new Database(file).close();
  const pounds = await setup("lb", file);
  expect(readdirSync(file + ".backups")).toHaveLength(1);
  const path = await pounds.create("Deadlift");
  expect(() =>
    pounds.db
      .prepare("INSERT INTO lift_entries VALUES (?,?,'2026-01-01',1,1,0)")
      .run(randomUUID(), randomUUID()),
  ).toThrow(/FOREIGN KEY/);
  await pounds.call(path, { ...lift, weight: 100 });
  expect((await pounds.call(path)).json()).toMatchObject({
    unit: "lb",
    entries: [{ weight: 100 }],
  });
  await pounds.app.close();
  const kg = await setup("kg", file);
  expect((await kg.call(path)).json()).toMatchObject({ unit: "kg", entries: [{ weight: 45.359 }] });
  expect(kg.db.prepare("SELECT weight_kg_millionths FROM lift_entries").get()).toEqual({
    weight_kg_millionths: 45359237,
  });
  expect(readdirSync(file + ".backups")).toHaveLength(1);
  await kg.app.close();
});
