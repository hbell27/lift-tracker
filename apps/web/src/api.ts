import { errorSchema } from "@lift-tracker/contracts";
import type { ZodType } from "zod";

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly confirmDate?: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  schema: ZodType<T>,
  options: { signal?: AbortSignal; method?: string; body?: unknown } = {},
): Promise<T> {
  const { body, ...init } = options;
  const response = await fetch("/api/v1" + path, {
    ...init,
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    const { error } = errorSchema.parse(data);
    throw new ApiError(error.code, error.message, error.confirmDate);
  }
  return schema.parse(data);
}
