// Problem+json builder for API responses.
import { AppException, isAppException } from "../base/AppException";
import { UnexpectedException } from "../system";
import { ValidationException } from "../domain";
import { RateLimitException } from "../security";

const TYPE_BASE = "https://errors.doctools.app/";

export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
  detail: string;
  instance?: string;
  request_id?: string;
  correlation_id?: string;
  timestamp: string;
  errors?: Array<{ path: string; code: string; message: string }>;
  retry?: { retryable: boolean; after_seconds?: number };
}

export function toProblem(
  err: unknown,
  opts: { instance?: string; request_id?: string; correlation_id?: string } = {},
): { problem: Problem; headers: Record<string, string> } {
  const e: AppException = isAppException(err)
    ? err
    : new UnexpectedException({
        message: err instanceof Error ? err.message : "Unexpected error",
        cause: err,
      });

  const problem: Problem = {
    type: `${TYPE_BASE}${e.code}`,
    title: e.name,
    status: e.status,
    code: e.code,
    detail: e.userMessage,
    instance: opts.instance,
    request_id: opts.request_id,
    correlation_id: opts.correlation_id,
    timestamp: new Date().toISOString(),
    retry: { retryable: e.retryable },
  };

  if (e instanceof ValidationException && e.errors) problem.errors = e.errors;

  const headers: Record<string, string> = {
    "Content-Type": "application/problem+json",
  };
  if (opts.request_id) headers["X-Request-Id"] = opts.request_id;
  if (e instanceof RateLimitException && e.retryAfterSeconds) {
    headers["Retry-After"] = String(e.retryAfterSeconds);
    problem.retry = { retryable: true, after_seconds: e.retryAfterSeconds };
  }

  return { problem, headers };
}
