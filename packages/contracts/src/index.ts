import { z } from "zod";
export const healthSchema = z.object({ status: z.literal("ok") });
export type Health = z.infer<typeof healthSchema>;
export const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string(), confirmDate: z.iso.date().optional() }),
});
export type ErrorResponse = z.infer<typeof errorSchema>;

export const unitSchema = z.enum(["kg", "lb"]);
export const newExerciseSchema = z.strictObject({ name: z.string().trim().min(1) });
export const exerciseSchema = newExerciseSchema.extend({ id: z.uuid() });
export const exerciseListSchema = z.array(exerciseSchema);
export const exerciseParams = z.object({ id: z.uuid() });
export const liftSchema = z.strictObject({
  sets: z.int().positive(),
  reps: z.int().positive(),
  weight: z
    .number()
    .nonnegative()
    .max(Math.floor(Number.MAX_SAFE_INTEGER / 1e6))
    .refine((n) => Number(n.toFixed(3)) === n),
});
export const submissionSchema = liftSchema.extend({ confirmDate: z.iso.date().optional() });
export const entrySchema = liftSchema.extend({
  weight: z.number().nonnegative(),
  id: z.uuid(),
  performanceDate: z.iso.date(),
});
export const historySchema = z.object({ unit: unitSchema, entries: z.array(entrySchema) });
export type Exercise = z.infer<typeof exerciseSchema>;
export type Submission = z.infer<typeof submissionSchema>;
export type History = z.infer<typeof historySchema>;

export const splitStateSchema = z.object({
  currentId: z.uuid().nullable(),
  splits: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      days: z.array(
        z.object({
          id: z.uuid(),
          name: z.string().nullable(),
          placements: z.array(z.object({ id: z.uuid(), exerciseId: z.uuid() })),
        }),
      ),
    }),
  ),
});
export const splitChangeSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), name: z.string().trim() }),
  z.strictObject({ action: z.literal("rename"), id: z.uuid(), name: z.string().trim() }),
  z.strictObject({ action: z.literal("duplicate"), id: z.uuid() }),
  z.strictObject({ action: z.literal("delete"), id: z.uuid(), nextId: z.uuid().nullable() }),
  z.strictObject({
    action: z.literal("place"),
    id: z.uuid().nullable(),
    exercise: z.union([newExerciseSchema, z.strictObject({ id: z.uuid() })]),
  }),
  z.strictObject({ action: z.literal("remove"), id: z.uuid(), placementId: z.uuid() }),
  z.strictObject({ action: z.literal("reorder"), id: z.uuid(), order: z.array(z.uuid()) }),
  z.strictObject({ action: z.literal("select"), id: z.uuid() }),
]);
export type SplitChange = z.infer<typeof splitChangeSchema>;
export type SplitState = z.infer<typeof splitStateSchema>;
