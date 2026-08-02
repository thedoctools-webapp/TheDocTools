// Phase 8 | Shared HTTP plumbing for provider adapters.
// Every outbound provider call goes through here so timeouts, retry
// classification, error surfacing and secret handling are identical.

import { PaymentError } from "./types.ts";

export interface ProviderCallOptions {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  url: string;
  headers?: Record<string, string>;
  body?: string | URLSearchParams;
  timeoutMs?: number;
  /** Provider-native idempotency header, when the provider supports one. */
  idempotencyHeader?: { name: string; value: string };
  providerKind: string;
}

export interface ProviderResponse<T = unknown> {
  status: number;
  body: T;
  requestId: string | null;
  latencyMs: number;
}

const RETRYABLE_STATUS = new Set([408, 409, 425, 429, 500, 502, 503, 504]);

export async function providerCall<T = unknown>(opts: ProviderCallOptions): Promise<ProviderResponse<T>> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15_000);
  const headers: Record<string, string> = { accept: "application/json", ...(opts.headers ?? {}) };
  if (opts.idempotencyHeader) headers[opts.idempotencyHeader.name] = opts.idempotencyHeader.value;

  let res: Response;
  try {
    res = await fetch(opts.url, {
      method: opts.method,
      headers,
      body: opts.body,
      signal: controller.signal,
      redirect: "manual",
    });
  } catch (err) {
    clearTimeout(timer);
    const aborted = (err as Error).name === "AbortError";
    // Outcome unknown: the request may have reached the provider and collected
    // money. Never treat this as "no charge happened".
    throw new PaymentError({
      code: aborted ? "provider_timeout" : "provider_unreachable",
      message: `${opts.providerKind} call did not complete: ${(err as Error).message}. Payment state is unknown and must be reconciled.`,
      status: 504,
      retryable: true,
      detail: { url: safeUrl(opts.url) },
    });
  }
  clearTimeout(timer);
  const latencyMs = Date.now() - started;
  const requestId =
    res.headers.get("request-id") ??
    res.headers.get("x-request-id") ??
    res.headers.get("paypal-debug-id") ??
    null;

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try { parsed = JSON.parse(text); } catch { parsed = { raw: text.slice(0, 2000) }; }
  }

  if (!res.ok) {
    console.error(JSON.stringify({
      event: "payment.provider.error",
      provider: opts.providerKind,
      status: res.status,
      request_id: requestId,
      url: safeUrl(opts.url),
      body: typeof parsed === "object" ? truncate(parsed) : null,
    }));
    throw new PaymentError({
      code: RETRYABLE_STATUS.has(res.status) ? "provider_temporary_error" : "provider_rejected",
      message: extractMessage(parsed) ?? `${opts.providerKind} returned ${res.status}`,
      status: res.status === 429 ? 429 : res.status >= 500 ? 502 : 400,
      retryable: RETRYABLE_STATUS.has(res.status),
      providerCode: extractCode(parsed),
      detail: truncate(parsed),
    });
  }

  return { status: res.status, body: parsed as T, requestId, latencyMs };
}

function safeUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}`;
  } catch {
    return "invalid_url";
  }
}

function truncate(value: unknown): unknown {
  const s = JSON.stringify(value ?? null);
  return s && s.length > 2000 ? { truncated: s.slice(0, 2000) } : value;
}

function extractMessage(body: unknown): string | undefined {
  const b = body as Record<string, any> | null;
  return b?.error?.message ?? b?.message ?? b?.error_description ??
    (Array.isArray(b?.errors) ? b?.errors?.[0]?.detail ?? b?.errors?.[0]?.error : undefined) ??
    b?.details?.[0]?.description;
}

function extractCode(body: unknown): string | undefined {
  const b = body as Record<string, any> | null;
  return b?.error?.code ?? b?.error?.decline_code ?? b?.type ?? b?.name ??
    (Array.isArray(b?.errors) ? b?.errors?.[0]?.code : undefined);
}

/** Constant-time comparison for signature verification. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function form(params: Record<string, string | number | boolean | undefined | null>): URLSearchParams {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    out.set(k, String(v));
  }
  return out;
}

/** Replay-window guard shared by every provider verifier. */
export function withinReplayWindow(timestampSeconds: number, toleranceSeconds = 300): boolean {
  if (!Number.isFinite(timestampSeconds)) return false;
  return Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds) <= toleranceSeconds;
}
