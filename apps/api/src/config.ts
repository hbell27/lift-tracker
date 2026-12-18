import { homedir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { unitSchema } from "@lift-tracker/contracts";

export const root = fileURLToPath(new URL("../../../", import.meta.url));
const schema = z.object({
  PORT: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(65535))
    .default(3000),
  LOG_LEVEL: z.enum(["silent", "fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  DATABASE_PATH: z.string().trim().min(1).optional(),
  WEIGHT_UNIT: unitSchema.default("kg"),
});
function dataDirectory() {
  if (process.platform === "win32")
    return process.env.LOCALAPPDATA || resolve(homedir(), "AppData/Local");
  if (process.platform === "darwin") return resolve(homedir(), "Library/Application Support");
  return process.env.XDG_DATA_HOME || resolve(homedir(), ".local/share");
}
export function config(env: NodeJS.ProcessEnv, development: boolean) {
  const { PORT: port, LOG_LEVEL: level, DATABASE_PATH, WEIGHT_UNIT: unit } = schema.parse(env);
  const database = DATABASE_PATH
    ? resolve(root, DATABASE_PATH)
    : development
      ? resolve(root, ".data/development.sqlite")
      : resolve(dataDirectory(), "lift-tracker/lift-tracker.sqlite");
  return { port, level, database, development, unit };
}
export type Config = ReturnType<typeof config>;
