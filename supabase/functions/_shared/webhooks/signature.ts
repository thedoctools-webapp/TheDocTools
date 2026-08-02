// Phase 7 | Webhook Platform | signature engine.
// Scheme: v1 = hex(HMAC-SHA256(secret, "<timestamp>.<rawBody>"))
// Signed timestamp + 5 minute replay window. Multiple `v1=` values may be
// present during secret rotation (old + new key both signed).

export const WEBHOOK_SIGNATURE_VERSION = "v1";
export const WEBHOOK_API_VERSION = "2026-08-01";
export const REPLAY_WINDOW_SECONDS = 300;

const enc = new TextEncoder();

export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Builds the `X-DocTools-Signature` header value for one or more active keys. */
export async function signPayload(
  secrets: { secret: string; key_version: number }[],
  timestamp: number,
  rawBody: string,
): Promise<string> {
  const parts: string[] = [];
  for (const s of secrets) {
    parts.push(`${WEBHOOK_SIGNATURE_VERSION}=${await hmacHex(s.secret, `${timestamp}.${rawBody}`)}`);
  }
  return [`t=${timestamp}`, ...parts].join(",");
}

/** Constant-time compare so verification cannot be timing-probed. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

/** Reference verifier | mirrors what consumers should implement. */
export async function verifySignature(
  header: string,
  rawBody: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<{ ok: boolean; reason?: string }> {
  const parts = header.split(",").map((p) => p.trim());
  const t = Number(parts.find((p) => p.startsWith("t="))?.slice(2));
  if (!Number.isFinite(t)) return { ok: false, reason: "missing_timestamp" };
  if (Math.abs(nowSeconds - t) > REPLAY_WINDOW_SECONDS) return { ok: false, reason: "timestamp_out_of_window" };
  const expected = await hmacHex(secret, `${t}.${rawBody}`);
  const provided = parts.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!provided.length) return { ok: false, reason: "missing_signature" };
  return provided.some((p) => timingSafeEqual(p, expected))
    ? { ok: true }
    : { ok: false, reason: "signature_mismatch" };
}

export function newSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return "whsec_" + Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}
