/**
 * Phase 7 | Webhook Platform | reference consumer verifier.
 *
 * Ship this logic in your endpoint. Steps:
 *  1. Read the RAW request body (never re-serialize parsed JSON).
 *  2. Read the `X-DocTools-Signature` header: `t=<unix>,v1=<hex>[,v1=<hex>]`.
 *  3. Reject if `|now - t| > 300` seconds (replay protection).
 *  4. Recompute HMAC-SHA256(secret, `${t}.${rawBody}`) and compare in
 *     constant time against every `v1=` value (multiple during rotation).
 *  5. De-duplicate on the event `id` | delivery is at-least-once.
 */
export const WEBHOOK_REPLAY_WINDOW_SECONDS = 300;

const subtle = () => globalThis.crypto.subtle;

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await subtle().importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await subtle().sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

export type VerifyResult = { ok: boolean; reason?: string; timestamp?: number };

export async function verifyWebhookSignature(
  signatureHeader: string | null | undefined,
  rawBody: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<VerifyResult> {
  if (!signatureHeader) return { ok: false, reason: "missing_header" };
  const parts = signatureHeader.split(",").map((p) => p.trim());
  const t = Number(parts.find((p) => p.startsWith("t="))?.slice(2));
  if (!Number.isFinite(t)) return { ok: false, reason: "missing_timestamp" };
  if (Math.abs(nowSeconds - t) > WEBHOOK_REPLAY_WINDOW_SECONDS) {
    return { ok: false, reason: "timestamp_out_of_window", timestamp: t };
  }
  const provided = parts.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!provided.length) return { ok: false, reason: "missing_signature", timestamp: t };
  const expected = await hmacSha256Hex(secret, `${t}.${rawBody}`);
  return provided.some((p) => timingSafeEqual(p, expected))
    ? { ok: true, timestamp: t }
    : { ok: false, reason: "signature_mismatch", timestamp: t };
}

/** Classifies an HTTP status the way the platform's retry engine does. */
export function isRetryableStatus(status: number | null): boolean {
  if (status === null) return true; // network / dns / tls / timeout
  if (status === 408 || status === 425 || status === 429) return true;
  return status >= 500;
}

/** Mirrors the server backoff: base * 2^(attempt-1), capped, +/-25% jitter. */
export function nextRetryDelayMs(
  attempt: number,
  baseMs = 30_000,
  maxMs = 21_600_000,
  jitter = 1,
): number {
  const raw = Math.min(baseMs * Math.pow(2, Math.max(attempt - 1, 0)), maxMs);
  return Math.round(raw * jitter);
}
