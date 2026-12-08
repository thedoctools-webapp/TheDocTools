import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export function decodeSegment(segment: string, label: string): Record<string, unknown> {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(segment)) throw new InvalidTextInput(`The ${label} is not valid Base64URL.`);
  const base64 = segment.replace(/=+$/, "").replace(/-/g, "+").replace(/_/g, "/");
  if (base64.length % 4 === 1) throw new InvalidTextInput(`The ${label} is not valid Base64URL.`);
  let text: string;
  try {
    const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
    text = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    throw new InvalidTextInput(`The ${label} is not valid Base64URL text.`);
  }
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new InvalidTextInput(`The ${label} is not valid JSON.`); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InvalidTextInput(`The ${label} must be a JSON object.`);
  return value as Record<string, unknown>;
}

export const iso = (seconds: unknown) => (typeof seconds === "number" && Number.isFinite(seconds) && Math.abs(seconds) < 8.64e12 ? new Date(seconds * 1000).toISOString() : undefined);

/** Splits a JWT and decodes its header and payload. Nothing is verified. */
export function readJwt(token: string): { header: Record<string, unknown>; payload: Record<string, unknown>; parts: string[] } {
  const trimmed = token.trim().replace(/^Bearer\s+/i, "");
  if (!trimmed) throw new InvalidTextInput("Paste a JWT to decode.");
  const parts = trimmed.split(".");
  if (parts.length === 5) throw new InvalidTextInput("This looks like an encrypted JWT (JWE). Its payload cannot be read without the key.");
  if (parts.length !== 3) throw new InvalidTextInput("A JWT has three parts separated by dots: header.payload.signature.");
  return { header: decodeSegment(parts[0], "header"), payload: decodeSegment(parts[1], "payload"), parts };
}

/** Decodes a JWT without verifying it. `nowSeconds` is injectable so expiry checks are testable. */
export function decodeJwt(token: string, nowSeconds: number): string {
  const { header, payload, parts } = readJwt(token);
  const claims: Record<string, string> = {};
  const issued = iso(payload.iat), notBefore = iso(payload.nbf), expires = iso(payload.exp);
  if (issued) claims.issuedAt = issued;
  if (notBefore) claims.notBefore = notBefore;
  if (expires) claims.expiresAt = expires;
  let status = "No expiry claim";
  if (typeof payload.nbf === "number" && payload.nbf > nowSeconds) status = "Not yet valid";
  else if (typeof payload.exp === "number") status = payload.exp <= nowSeconds ? "Expired" : "Not expired";
  return JSON.stringify({
    header,
    payload,
    signature: parts[2] ? "present, not verified" : "missing (unsecured token)",
    timing: { status, ...claims },
  }, null, 2);
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => decodeJwt(text, Math.floor(Date.now() / 1000)), ctx, { working: "Decoding token", done: "Token decoded", failed: "JWT decoding" });
}
