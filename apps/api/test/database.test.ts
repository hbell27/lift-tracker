import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import Database from "better-sqlite3";
import { openDatabase } from "../src/database.js";

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "lift-db-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "test.sqlite");
  const put = (name: string, sql: string) => writeFileSync(join(dir, name), sql);
  const open = () => openDatabase(file, dir);
  put("001_create.sql", "CREATE TABLE sample (value INTEGER); INSERT INTO sample VALUES (1);");
  return { file, open, put, backups: file + ".backups" };
}

it("applies migrations once, backs up before upgrade and enables foreign keys", async () => {
  const { open, put, backups } = fixture();
  const db = await open();
  expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
  db.close();
  (await open()).close();
  put("002_update.sql", "UPDATE sample SET value=value+1;");
  (await open()).close();
  const latest = await open();
  expect(latest.prepare("SELECT * FROM sample").all()).toEqual([{ value: 2 }]);
  latest.close();
  const copies = readdirSync(backups);
  expect(copies).toHaveLength(1);
  const original = new Database(join(backups, copies[0]!), { readonly: true });
  expect(original.prepare("SELECT * FROM sample").get()).toEqual({ value: 1 });
  original.close();
});

it("aborts opening before any upgrade if the backup cannot be written", async () => {
  const { open, put, backups, file } = fixture();
  (await open()).close();
  writeFileSync(backups, "blocked");
  put("002_change.sql", "DROP TABLE sample;");
  await expect(open()).rejects.toThrow();
  const db = new Database(file);
  expect(db.pragma("user_version", { simple: true })).toBe(1);
  db.close();
});

it("rolls back all pending changes on failure and releases the file", async () => {
  const { open, put, file } = fixture();
  (await open()).close();
  put("002_change.sql", "DELETE FROM sample;");
  put("003_fail.sql", "INSERT INTO missing VALUES (1);");
  await expect(open()).rejects.toThrow();
  const db = new Database(file);
  expect(db.pragma("user_version", { simple: true })).toBe(1);
  expect(db.prepare("SELECT * FROM sample").get()).toEqual({ value: 1 });
  db.close();
});

it("rejects missing migration numbers", async () => {
  const { open, put } = fixture();
  put("003_gap.sql", "SELECT 1;");
  await expect(open()).rejects.toThrow("consecutive");
});
