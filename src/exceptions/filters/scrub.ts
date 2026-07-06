// PII scrubber and safe stringifier for logs/responses.
const SENSITIVE_KEYS = /pass(word)?|secret|token|api[_-]?key|authorization|cookie|ssn|card|cvv/i;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

export function scrub(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[truncated]";
  if (value == null) return value;
  if (typeof value === "string") return value.replace(EMAIL_RE, "[redacted-email]");
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => scrub(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.test(k)) out[k] = "[redacted]";
    else out[k] = scrub(v, depth + 1);
  }
  return out;
}

export function safeStringify(value: unknown, maxLen = 4000): string {
  try {
    const s = JSON.stringify(scrub(value));
    return s.length > maxLen ? s.slice(0, maxLen) + "..." : s;
  } catch {
    return "[unserializable]";
  }
}
