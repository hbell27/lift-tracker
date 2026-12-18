import { expect, it, onTestFinished } from "vitest";
import { config } from "../src/config.js";
import { openDatabase } from "../src/database.js";
import { createServer } from "../src/server.js";

const host = "127.0.0.1:3000";
const url = "/api/v1/health";
async function setup() {
  const db = await openDatabase(":memory:");
  const app = await createServer(config({ LOG_LEVEL: "silent" }, true), db);
  onTestFinished(async () => {
    await app.close();
  });
  return { db, app };
}

it("validates the configuration and separates development from production", () => {
  for (const env of [
    { PORT: "0" },
    { PORT: "65536" },
    { PORT: "wrong" },
    { LOG_LEVEL: "all" },
    { DATABASE_PATH: " " },
  ])
    expect(() => config(env, true)).toThrow();
  expect(config({}, true).database).not.toBe(config({}, false).database);
  expect(config({ PORT: "3210" }, true).port).toBe(3210);
});

it("checks live SQLite connectivity and sanitizes database failures", async () => {
  const { app, db } = await setup();
  const headers = { host, origin: "http://127.0.0.1:5173" };
  const ok = await app.inject({ url, headers });
  expect(ok.statusCode).toBe(200);
  expect(ok.json()).toEqual({ status: "ok" });
  db.close();
  const failed = await app.inject({ url, headers });
  expect(failed.statusCode).toBe(503);
  expect(failed.json()).toEqual({
    error: { code: "DATABASE_UNAVAILABLE", message: "Database unavailable." },
  });
});

it("rejects unexpected hosts and origins", async () => {
  const { app } = await setup();
  for (const headers of [
    { host: "example.com" },
    { host, origin: "https://example.com" },
    { host, origin: "null" },
  ]) {
    const response = await app.inject({ url, headers });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("FORBIDDEN");
  }
});

it("documents health and returns JSON for missing API routes", async () => {
  const { app } = await setup();
  const docs = await app.inject({ url: "/docs/json", headers: { host } });
  expect(docs.json().paths[url].get.responses).toHaveProperty("503");
  const missing = await app.inject({
    url: "/api/v1/missing",
    headers: { host, accept: "text/html" },
  });
  expect(missing.statusCode).toBe(404);
  expect(missing.json().error.code).toBe("NOT_FOUND");
});
