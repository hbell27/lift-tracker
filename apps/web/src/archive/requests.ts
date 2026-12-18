import {
  exerciseListSchema,
  exerciseSchema,
  historySchema,
  entrySchema,
  type Submission,
} from "@lift-tracker/contracts";
import { request } from "../api";

const path = "/exercises";
export const listExercises = (signal: AbortSignal) => request(path, exerciseListSchema, { signal });
export const addExercise = (name: string) =>
  request(path, exerciseSchema, { method: "POST", body: { name } });
export const getHistory = (id: string, signal: AbortSignal) =>
  request(path + "/" + id + "/entries", historySchema, { signal });
export const submitEntry = (id: string, body: Submission) =>
  request(path + "/" + id + "/entries", entrySchema, { method: "POST", body });
