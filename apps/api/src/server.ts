import { resolve } from "node:path";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { errorSchema, healthSchema, type ErrorResponse } from "@lift-tracker/contracts";
import type Database from "better-sqlite3";
import { root, type Config } from "./config.js";
import { splitRoutes } from "./splits/routes.js";
import { exerciseRoutes } from "./exercises/routes.js";

function problem(code: string, message: string): ErrorResponse {
  return { error: { code, message } };
}

export async function createServer(config: Config, db: Database.Database) {
  const { port, development, level } = config;
  const app = Fastify({
    logger: {
      level,
      ...(development && level !== "silent" ? { transport: { target: "pino-pretty" } } : {}),
    },
    logController: new Fastify.LogController({ disableRequestLogging: true }),
  }).withTypeProvider<ZodTypeProvider>();
  app.addHook("onClose", async () => {
    if (db.open) db.close();
  });
  const hosts = new Set(["127.0.0.1:" + port, "localhost:" + port]);
  const origins = new Set([...hosts].map((host) => "http://" + host));
  if (development) {
    origins.add("http://127.0.0.1:5173");
    origins.add("http://localhost:5173");
  }
  app.addHook("onRequest", async (request, reply) => {
    const { host, origin } = request.headers;
    if (!host || !hosts.has(host) || (origin !== undefined && !origins.has(origin))) {
      return reply.code(403).send(problem("FORBIDDEN", "Local requests only."));
    }
  });
  app.setErrorHandler((error, request, reply) => {
    if (
      error instanceof Error &&
      "statusCode" in error &&
      typeof error.statusCode === "number" &&
      error.statusCode >= 400 &&
      error.statusCode < 500
    ) {
      return reply.code(error.statusCode).send(problem("INVALID_REQUEST", "Invalid request."));
    }
    request.log.error({ requestId: request.id }, "Request failed");
    return reply.code(500).send(problem("INTERNAL_ERROR", "Request failed."));
  });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  if (development) {
    await app.register(import("@fastify/swagger"), {
      openapi: { info: { title: "Lift Tracker", version: "1.0.0" } },
      transform: jsonSchemaTransform,
    });
    await app.register(import("@fastify/swagger-ui"), { routePrefix: "/docs" });
  } else {
    await app.register(fastifyStatic, { root: resolve(root, "apps/web/dist"), wildcard: false });
  }
  app.setNotFoundHandler((request, reply) => {
    const path = request.url.split("?")[0]!;
    if (
      !development &&
      request.method === "GET" &&
      request.headers.accept?.includes("text/html") &&
      !/^\/(api|docs|assets)(\/|$)/.test(path)
    ) {
      return reply.sendFile("index.html");
    }
    return reply.code(404).send(problem("NOT_FOUND", "Route not found."));
  });
  app.get(
    "/api/v1/health",
    {
      schema: {
        summary: "Check local SQLite connectivity",
        response: { 200: healthSchema, 503: errorSchema },
      },
    },
    async (request, reply) => {
      try {
        db.prepare("SELECT 1").get();
      } catch {
        request.log.warn("Database check failed");
        return reply.code(503).send(problem("DATABASE_UNAVAILABLE", "Database unavailable."));
      }
      return reply.code(200).send({ status: "ok" });
    },
  );
  await app.register(exerciseRoutes, { prefix: "/api/v1/exercises", db, unit: config.unit });
  await app.register(splitRoutes, { prefix: "/api/v1/splits", db });
  return app;
}
