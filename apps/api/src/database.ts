import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { migrate } from "@blackglory/better-sqlite3-migrations";

const migrationsDirectory = fileURLToPath(new URL("../migrations/", import.meta.url));

function migrations(directory: string) {
  return readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name, i) => {
      const version = i + 1;
      if (!/^\d{3}_[\w-]+\.sql$/.test(name) || Number(name.slice(0, 3)) !== version)
        throw new Error("Expected consecutive SQL migrations starting at 001: " + name);
      return {
        version,
        up: readFileSync(join(directory, name), "utf8"),
        down: () => {
          throw new Error("Downgrades are disabled");
        },
      };
    });
}

async function backup(db: Database.Database, file: string) {
  const folder = file + ".backups";
  mkdirSync(folder, { recursive: true });
  const destination = join(folder, Date.now() + "-" + randomUUID() + ".sqlite");
  await db.backup(destination + ".partial");
  renameSync(destination + ".partial", destination);
}

export async function openDatabase(file: string, directory = migrationsDirectory) {
  const scripts = migrations(directory);
  const existing = existsSync(file);
  mkdirSync(dirname(file), { recursive: true });
  const db = new Database(file);
  try {
    db.pragma("foreign_keys = ON");
    const version = db.pragma("user_version", { simple: true }) as number;
    if (existing && version < scripts.length) await backup(db, file);
    db.transaction(() => migrate(db, scripts, { throwOnNewerVersion: true })).immediate();
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
