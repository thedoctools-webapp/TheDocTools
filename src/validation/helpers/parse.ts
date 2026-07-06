// Thin parsing helpers used by controllers, services, and the UI so callers
// stay a single line.
import type { ZodSchema, ZodError } from "zod";
import { DomainError, zodToProblem, type Problem } from "../errors/problem";

export type ParseResult<T> =
  | { success: true; data: T }
  | { success: false; problem: Problem; error: ZodError };

export function safeParse<T>(schema: ZodSchema<T>, input: unknown, instance?: string): ParseResult<T> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { success: true, data: parsed.data };
  return { success: false, problem: zodToProblem(parsed.error, instance), error: parsed.error };
}

export function parseOrThrow<T>(schema: ZodSchema<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new DomainError(
    "validation.field_invalid",
    422,
    "One or more fields are invalid.",
    zodToProblem(parsed.error).errors,
  );
}
