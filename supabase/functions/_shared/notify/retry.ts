// Retry policy + failure classification for notification delivery.

export type FailureClass =
  | "temporary"
  | "permanent"
  | "provider"
  | "rate_limit"
  | "validation"
  | "suppressed";

export interface RetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  jitterRatio: number;
}

export const DEFAULT_RETRY: RetryPolicy = {
  maxAttempts: 6,
  baseDelayMs: 15_000,
  maxDelayMs: 6 * 60 * 60 * 1000,
  jitterRatio: 0.2,
};

/** Exponential backoff with full-ish jitter. Never unbounded. */
export function nextDelayMs(attempt: number, policy: RetryPolicy = DEFAULT_RETRY): number {
  const raw = policy.baseDelayMs * Math.pow(2, Math.max(0, attempt - 1));
  const capped = Math.min(raw, policy.maxDelayMs);
  const jitter = capped * policy.jitterRatio * (Math.random() * 2 - 1);
  return Math.max(1000, Math.round(capped + jitter));
}

export function classifyHttp(status: number, body = ""): FailureClass {
  if (status === 429) return "rate_limit";
  if (status === 400 || status === 422) return "validation";
  if (status === 401 || status === 403) return "provider";
  if (status === 404 || status === 410) return "permanent";
  if (status >= 500) return "temporary";
  if (/suppress|unsubscrib|blocklist/i.test(body)) return "suppressed";
  if (/invalid (email|number|token)|hard bounce|does not exist/i.test(body)) return "permanent";
  return "temporary";
}

export function isRetryable(cls: FailureClass): boolean {
  return cls === "temporary" || cls === "rate_limit" || cls === "provider";
}
