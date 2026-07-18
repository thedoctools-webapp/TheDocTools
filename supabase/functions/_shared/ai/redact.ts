// Wave J | Guardrails: lightweight PII detection + redaction.
//
// Rules are intentionally regex-based and side-effect free so they can run
// inline on every gateway request without adding latency. Detections are
// returned as structured counts so the gateway can log them to
// `ai_moderation_events` (severity=info, rule=pii.<type>) for audit without
// blocking the request unless the caller opts in.

export type PiiType =
  | "email"
  | "phone"
  | "ssn"
  | "credit_card"
  | "iban"
  | "ipv4"
  | "jwt"
  | "aws_access_key";

export interface PiiFinding {
  type: PiiType;
  count: number;
  sample?: string; // first hit, already masked
}

export interface RedactResult {
  text: string;
  findings: PiiFinding[];
  redacted: boolean;
}

const PATTERNS: Array<{ type: PiiType; regex: RegExp; token: string }> = [
  { type: "email", regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, token: "[REDACTED_EMAIL]" },
  { type: "jwt", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, token: "[REDACTED_JWT]" },
  { type: "aws_access_key", regex: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, token: "[REDACTED_AWS_KEY]" },
  { type: "iban", regex: /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g, token: "[REDACTED_IBAN]" },
  { type: "ssn", regex: /\b\d{3}-\d{2}-\d{4}\b/g, token: "[REDACTED_SSN]" },
  { type: "phone", regex: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b/g, token: "[REDACTED_PHONE]" },
  { type: "credit_card", regex: /\b(?:\d[ -]?){13,19}\b/g, token: "[REDACTED_CC]" },
  { type: "ipv4", regex: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\b/g, token: "[REDACTED_IP]" },
];

function luhnValid(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function mask(hit: string): string {
  if (hit.length <= 4) return "*".repeat(hit.length);
  return `${hit.slice(0, 2)}${"*".repeat(Math.max(1, hit.length - 4))}${hit.slice(-2)}`;
}

/** Redact well-known PII from `input`. Non-mutating; returns a new string. */
export function redactPii(input: string): RedactResult {
  if (!input) return { text: input, findings: [], redacted: false };
  let out = input;
  const findings: PiiFinding[] = [];
  for (const p of PATTERNS) {
    const hits: string[] = [];
    out = out.replace(p.regex, (match) => {
      if (p.type === "credit_card" && !luhnValid(match)) return match; // avoid long-number false positives
      hits.push(match);
      return p.token;
    });
    if (hits.length > 0) {
      findings.push({ type: p.type, count: hits.length, sample: mask(hits[0]) });
    }
  }
  return { text: out, findings, redacted: findings.length > 0 };
}

/** Aggregate PII detection across system + prompt + last user message. */
export function detectPii(parts: Array<string | undefined | null>): PiiFinding[] {
  const joined = parts.filter(Boolean).join("\n\n");
  return redactPii(joined).findings;
}
