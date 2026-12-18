import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config, root } from "./config.js";
import { openDatabase } from "./database.js";
import { createServer } from "./server.js";

const envFile = resolve(root, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);
const settings = config(process.env, process.argv.includes("--dev"));
const db = await openDatabase(settings.database);
const app = await createServer(settings, db);
await app.listen({ host: "127.0.0.1", port: settings.port });
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void app.close());
}
