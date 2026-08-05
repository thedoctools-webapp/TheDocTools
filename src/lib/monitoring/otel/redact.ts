// Secret / PII redaction for every telemetry signal.
// Applied before a log, span, or event ever leaves the process. There is no
// opt-out: the ingest edge function runs the same routine again server side so a
// hand-rolled fetch cannot bypass it.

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

// Value-shaped detectors for secrets that arrive inside free-form strings.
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
  for (const { re, replace } of VALUE_PATTERNS) {
    out = out.replace(re, replace);
  }
  return out;
}

/**
 * Deep-redact an arbitrary value. Sensitive keys are dropped entirely, string
 * values are scrubbed for secret-shaped substrings, and cycles are handled.
 */
export function redact<T>(value: T, depth = 0, seen = new WeakSet<object>()): T {
  if (depth > 8) return "[TRUNCATED]" as unknown as T;
  if (value == null) return value;
  if (typeof value === "string") return redactString(value) as unknown as T;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString() as unknown as T;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message),
      stack: value.stack ? redactString(value.stack) : undefined,
    } as unknown as T;
  }
  if (typeof value === "object") {
    if (seen.has(value as object)) return "[CIRCULAR]" as unknown as T;
    seen.add(value as object);
    if (Array.isArray(value)) {
      return value.slice(0, 100).map((v) => redact(v, depth + 1, seen)) as unknown as T;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(k)) {
        out[k] = REDACTED;
        continue;
      }
      out[k] = redact(v, depth + 1, seen);
    }
    return out as unknown as T;
  }
  return undefined as unknown as T;
}

/** Redact a headers-like record, keeping key names for debuggability. */
export function redactHeaders(headers: Record<string, string> | Headers): Record<string, string> {
  const entries = headers instanceof Headers ? Array.from(headers.entries()) : Object.entries(headers);
  const out: Record<string, string> = {};
  for (const [k, v] of entries) {
    out[k.toLowerCase()] = isSensitiveKey(k) ? REDACTED : redactString(v);
  }
  return out;
}

/** Strip query-string secrets from a URL while keeping the shape readable. */
export function redactUrl(raw: string): string {
  try {
    const url = new URL(raw, "http://local");
    url.searchParams.forEach((v, k) => {
      if (isSensitiveKey(k)) url.searchParams.set(k, REDACTED);
      else url.searchParams.set(k, redactString(v));
    });
    return raw.startsWith("http") ? url.toString() : `${url.pathname}${url.search}`;
  } catch {
    return redactString(raw);
  }
}
