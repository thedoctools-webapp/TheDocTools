// Shared service-layer utilities for edge functions:
// - Idempotency (claim + complete) backed by public.idempotency_keys
// - Domain event emission via emit_service_event (append + outbox enqueue)
// - Structured logging + consistent error mapping
// - Auth context extraction from the incoming request
//
// Edge functions should stay thin controllers: parse input, call one
// application-service method that uses these helpers, translate to HTTP.

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export const admin: SupabaseClient = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

export type ServiceError = {
  code: "bad_request" | "unauthorized" | "forbidden" | "not_found" | "conflict" | "rate_limited" | "internal";
  message: string;
  details?: unknown;
};

export class ServiceException extends Error {
  code: ServiceError["code"];
  details?: unknown;
  constructor(err: ServiceError) {
    super(err.message);
    this.code = err.code;
    this.details = err.details;
  }
}

const HTTP_STATUS: Record<ServiceError["code"], number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  internal: 500,
};

export function log(
  level: "info" | "warn" | "error",
  service: string,
  event: string,
  extra: Record<string, unknown> = {},
) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, service, event, ...extra });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export async function getAuthUserId(req: Request): Promise<string | null> {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

export async function hashRequest(input: unknown): Promise<string> {
  const body = typeof input === "string" ? input : JSON.stringify(input ?? null);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export type IdempotencyResult<T> =
  | { replay: false }
  | { replay: true; status: string; response: T | null };

/**
 * Claim an idempotency key. Returns `{replay:false}` if this is the first
 * request and the caller should proceed to execute. Returns
 * `{replay:true,...}` if a stored response should be returned instead.
 * Throws ServiceException('conflict') if the same key is reused with a
 * different request payload.
 */
export async function claimIdempotency<T>(params: {
  key: string;
  scope: string;
  request: unknown;
  ttlSeconds?: number;
  userId?: string | null;
}): Promise<IdempotencyResult<T>> {
  const requestHash = await hashRequest(params.request);
  const { data, error } = await admin.rpc("claim_idempotency_key", {
    _key: params.key,
    _scope: params.scope,
    _request_hash: requestHash,
    _ttl_seconds: params.ttlSeconds ?? 86400,
    _user_id: params.userId ?? null,
  });
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return { replay: false };
  if (row.claimed) return { replay: false };
  if (row.status === "conflict") {
    throw new ServiceException({
      code: "conflict",
      message: "Idempotency key reused with a different request body",
    });
  }
  return { replay: true, status: row.status, response: (row.response ?? null) as T | null };
}

export async function completeIdempotency(params: {
  key: string;
  scope: string;
  response: unknown;
  status?: "completed" | "failed";
}): Promise<void> {
  const { error } = await admin.rpc("complete_idempotency_key", {
    _key: params.key,
    _scope: params.scope,
    _response: params.response ?? null,
    _status: params.status ?? "completed",
  });
  if (error) log("warn", "idempotency", "complete_failed", { error: error.message });
}

/**
 * Append a domain event and enqueue an outbox record for downstream fanout.
 * Never throws to the caller: event emission must not fail the primary op.
 */
export async function emitEvent(params: {
  eventName: string;
  aggregateType?: string;
  aggregateId?: string;
  payload?: Record<string, unknown>;
  actorId?: string | null;
}): Promise<void> {
  const { error } = await admin.rpc("emit_service_event", {
    _event_name: params.eventName,
    _aggregate_type: params.aggregateType ?? null,
    _aggregate_id: params.aggregateId ?? null,
    _payload: params.payload ?? {},
    _actor_id: params.actorId ?? null,
  });
  if (error) log("warn", "events", "emit_failed", { event: params.eventName, error: error.message });
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-idempotency-key, x-signature",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
};

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...headers },
  });
}

export function errorResponse(err: unknown, service: string) {
  if (err instanceof ServiceException) {
    return jsonResponse({ error: err.code, message: err.message, details: err.details }, HTTP_STATUS[err.code]);
  }
  const message = err instanceof Error ? err.message : "Internal error";
  log("error", service, "unhandled", { message });
  return jsonResponse({ error: "internal", message: "Internal error" }, 500);
}

export function preflight(req: Request): Response | null {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  return null;
}
