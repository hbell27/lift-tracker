import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import type Database from "better-sqlite3";
import {
  entrySchema,
  errorSchema,
  exerciseListSchema,
  exerciseParams,
  exerciseSchema,
  historySchema,
  newExerciseSchema,
  submissionSchema,
} from "@lift-tracker/contracts";
import { performanceDate, type WeightUnit } from "@lift-tracker/domain";
import { archive } from "./repository.js";

const missing = { error: { code: "EXERCISE_NOT_FOUND", message: "Exercise not found." } };
export const exerciseRoutes: FastifyPluginAsyncZod<{
  db: Database.Database;
  unit: WeightUnit;
}> = async (app, { db, unit }) => {
  const store = archive(db, unit);
  app.get("/", { schema: { response: { 200: exerciseListSchema } } }, async () => store.list());
  app.post(
    "/",
    {
      schema: {
        body: newExerciseSchema,
        response: { 201: exerciseSchema, 400: errorSchema, 409: errorSchema },
      },
    },
    async (req, reply) => {
      const exercise = store.create(req.body.name);
      if (!exercise)
        return reply.code(409).send({
          error: {
            code: "DUPLICATE_EXERCISE",
            message: "An exercise with that name already exists.",
          },
        });
      return reply.code(201).send(exercise);
    },
  );
  app.get(
    "/:id/entries",
    {
      schema: {
        params: exerciseParams,
        response: { 200: historySchema, 404: errorSchema, 400: errorSchema },
      },
    },
    async (req, reply) => {
      const history = store.history(req.params.id);
      if (!history) return reply.code(404).send(missing);
      return reply.code(200).send(history);
    },
  );
  app.post(
    "/:id/entries",
    {
      schema: {
        params: exerciseParams,
        body: submissionSchema,
        response: { 201: entrySchema, 400: errorSchema, 404: errorSchema, 409: errorSchema },
      },
    },
    async (req, reply) => {
      const date = performanceDate(new Date());
      const result = store.submit(req.params.id, req.body, date);
      if (result === "missing") return reply.code(404).send(missing);
      if (result === "confirm")
        return reply.code(409).send({
          error: {
            code: "CONFIRM_SAME_DAY",
            message: "Are you sure you want to add another entry?",
            confirmDate: date,
          },
        });
      return reply.code(201).send(result);
    },
  );
};
