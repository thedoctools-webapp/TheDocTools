export function rateLimitAllows(data: boolean | null, failed: boolean): boolean {
  return !failed && data === true;
}

// The address a visitor's request arrived from. The platform's own header is
// preferred; a forwarded list is read from the end, because the last entry is
// the one written by the platform and earlier ones can be typed by the sender.
export function visitorAddress(headers: Headers): string {
  const direct = headers.get("cf-connecting-ip")?.trim();
  if (direct) return direct.slice(0, 64);
  const forwarded = (headers.get("x-forwarded-for") ?? "")
    .split(",").map((part) => part.trim()).filter(Boolean);
  return (forwarded[forwarded.length - 1] ?? "unknown").slice(0, 64);
}

// The same address for a log or audit record, or null when none is known.
export function recordedAddress(headers: Headers): string | null {
  const address = visitorAddress(headers);
  return address === "unknown" ? null : address;
}

// Counter name for a visitor limit. It never uses anything the sender can
// choose freely (an unverified sign-in token, a body field), only the address.
export function visitorBucket(scope: string, headers: Headers): string {
  return `${scope}:visitor:${visitorAddress(headers)}`;
}

// Limits for handlers open to visitors, per address per window.
export const VISITOR_LIMITS = {
  "monitoring-ingest": { limit: 120, windowSeconds: 60 },
  "web-vitals-ingest": { limit: 120, windowSeconds: 60 },
  "analytics-ingest": { limit: 120, windowSeconds: 60 },
  "track-ingest": { limit: 120, windowSeconds: 60 },
  "file-share-download": { limit: 60, windowSeconds: 60 },
  // Each of these saves a record for a request that proves nothing about the sender.
  "webauthn-auth-options": { limit: 30, windowSeconds: 60 },
  "oauth-device-authorize": { limit: 30, windowSeconds: 60 },
  "oauth-par": { limit: 60, windowSeconds: 60 },
  "api-gateway-refused": { limit: 60, windowSeconds: 60 },
} as const;
export type VisitorScope = keyof typeof VISITOR_LIMITS;

// Password guesses allowed against one shared file, whoever sends them.
export const SHARE_PASSWORD_LIMIT = { limit: 10, windowSeconds: 600 } as const;
