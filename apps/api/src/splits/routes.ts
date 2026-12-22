import type Database from "better-sqlite3";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { splitChangeSchema, splitStateSchema, errorSchema } from "@lift-tracker/contracts";
import { splitStore, SplitError } from "./repository.js";

export const splitRoutes: FastifyPluginAsyncZod<{ db: Database.Database }> = async (
  app,
  { db },
) => {
  const store = splitStore(db);
  app.get("/", { schema: { response: { 200: splitStateSchema } } }, async () => store.read());
  app.post(
    "/",
    {
      schema: {
        body: splitChangeSchema,
        response: { 200: splitStateSchema, 400: errorSchema, 404: errorSchema, 409: errorSchema },
      },
    },
    async (req, reply) => {
      try {
        return store.change(req.body);
      } catch (error) {
        if (error instanceof SplitError)
          return reply
            .code(error.status)
            .send({ error: { code: error.code, message: error.message } });
        throw error;
      }
    },
  );
};
