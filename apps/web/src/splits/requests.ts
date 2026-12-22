import { splitStateSchema, type SplitChange } from "@lift-tracker/contracts";
import { request } from "../api";
export const listSplits = (signal: AbortSignal) => request("/splits", splitStateSchema, { signal });
export const changeSplit = (body: SplitChange) =>
  request("/splits", splitStateSchema, { method: "POST", body });
