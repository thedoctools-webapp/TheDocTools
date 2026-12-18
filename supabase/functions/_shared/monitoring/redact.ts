import { isUnsafeObjectKey } from "../security-boundaries.ts";
// Server-side mirror of src/lib/monitoring/otel/redact.ts.
// Ingest re-runs redaction so a hand-rolled request cannot bypass the client SDK.

const SENSITIVE_KEY_PATTERNS: RegExp[] = [
  /pass(word|phrase)?/i,
  /secret/i,
  /^authorization$/i,
  /^cookie$/i,
  /^set-cookie$/i,
  /api[-_]?key/i,
  /access[-_]?token/i,
  /refresh[-_]?token/i,
  /id[-_]?token/i,
  /bearer/i,
  /private[-_]?key/i,
  /client[-_]?secret/i,
  /signing[-_]?key/i,
  /session[-_]?token/i,
  /^token$/i,
  /^jwt$/i,
  /credential/i,
  /card[-_]?number/i,
  /^cvc$/i,
  /^cvv$/i,
  /^pan$/i,
  /iban/i,
  /routing[-_]?number/i,
  /account[-_]?number/i,
  /^ssn$/i,
  /tax[-_]?id/i,
  /^otp$/i,
  /recovery[-_]?code/i,
  /^dob$/i,
  /date[-_]?of[-_]?birth/i,
];

const VALUE_PATTERNS: Array<{ re: RegExp; replace: string }> = [
  { re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, replace: "[REDACTED_JWT]" },
  { re: /\bsk_(live|test)_[A-Za-z0-9]{8,}\b/g, replace: "[REDACTED_KEY]" },
  { re: /\b(pk|rk|whsec)_[A-Za-z0-9_]{8,}\b/g, replace: "[REDACTED_KEY]" },
  { re: /\bsbp_[A-Za-z0-9]{16,}\b/g, replace: "[REDACTED_KEY]" },
  { re: /\bgh[pousr]_[A-Za-z0-9]{16,}\b/g, replace: "[REDACTED_KEY]" },
  { re: /\blovc_[A-Za-z0-9]{8,}\b/g, replace: "[REDACTED_KEY]" },
  { re: /-{5}BEGIN [A-Z ]*PRIVATE KEY-{5}[\s\S]*?-{5}END [A-Z ]*PRIVATE KEY-{5}/g, replace: "[REDACTED_PRIVATE_KEY]" },
  { re: /\bBearer\s+[A-Za-z0-9._~+/-]{12,}=*/gi, replace: "Bearer [REDACTED]" },
  { re: /\b\d{13,19}\b(?=\D*$)/g, replace: "[REDACTED_PAN]" },
  { re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replace: "[REDACTED_EMAIL]" },
];

export const REDACTED = "[REDACTED]";

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((re) => re.test(key));
}

export function redactString(input: string): string {
  let out = input;
  for (const { re, replace } of VALUE_PATTERNS) out = out.replace(re, replace);
  return out;
}

export function redact<T>(value: T, depth = 0, seen = new WeakSet<object>()): T {
  if (depth > 8) return "[TRUNCATED]" as unknown as T;
  if (value == null) return value;
  if (typeof value === "string") return redactString(value) as unknown as T;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "object") {
    if (seen.has(value as object)) return "[CIRCULAR]" as unknown as T;
    seen.add(value as object);
    if (Array.isArray(value)) {
      return value.slice(0, 100).map((v) => redact(v, depth + 1, seen)) as unknown as T;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isUnsafeObjectKey(k)) continue;
      out[k] = isSensitiveKey(k) ? REDACTED : redact(v, depth + 1, seen);
    }
    return out as unknown as T;
  }
  return undefined as unknown as T;
}
