// v1 REST API - thin transport that delegates to service helpers.
// Consistent envelope: { data?, meta?, error? }, correlation id on every
// response, per-caller rate limits, JWT or API-key auth, and an OpenAPI
// descriptor at /openapi.json.
//
// Route surface (v1):
//   GET  /v1/health           - liveness (public)
//   GET  /v1/openapi.json     - OpenAPI 3.1 descriptor (public)
//   GET  /v1/me               - current caller (JWT or API key)
//   GET  /v1/tools            - list published tools
//   GET  /v1/tools/:slug      - fetch one published tool
//   POST /v1/events           - emit a domain event (auth required)
//
// This function is intentionally additive and never replaces existing
// functions like api-gateway, ai-run, or track.

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";
import {
  admin,
  claimIdempotency,
  completeIdempotency,
  emitEvent,
  errorResponse,
  getAuthUserId,
  jsonResponse,
  log,
  ServiceException,
} from "../_shared/service.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";

const API_VERSION = "v1";

type CallerKind = "anon" | "user" | "api_key";
type Caller = {
  kind: CallerKind;
  userId: string | null;
  apiKeyId?: string;
  scopes?: string[];
  rateLimit: number;
  bucketKey: string;
};

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function resolveCaller(req: Request): Promise<Caller> {
  const ip = ipFromRequest(req);
  const auth = req.headers.get("Authorization") ?? "";
  const raw = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";

  // 1. Raw API key path (opaque, non-JWT)
  if (raw && !raw.includes(".")) {
    const keyHash = await sha256(raw);
    const { data: key } = await admin
      .from("api_keys")
      .select("id, user_id, scopes, rate_limit_per_min, revoked_at, expires_at")
      .eq("key_hash", keyHash)
      .maybeSingle();
    if (key && !key.revoked_at && (!key.expires_at || new Date(key.expires_at) > new Date())) {
      return {
        kind: "api_key",
        userId: key.user_id,
        apiKeyId: key.id,
        scopes: (key.scopes ?? []) as string[],
        rateLimit: key.rate_limit_per_min ?? 60,
        bucketKey: `apikey:${key.id}`,
      };
    }
  }

  // 2. JWT path
  const userId = await getAuthUserId(req);
  if (userId) {
    return { kind: "user", userId, rateLimit: 120, bucketKey: `user:${userId}` };
  }

  return { kind: "anon", userId: null, rateLimit: 30, bucketKey: `ip:${ip}` };
}

function envelope(data: unknown, meta?: Record<string, unknown>) {
  return meta ? { data, meta } : { data };
}

function newCorrelationId(): string {
  return crypto.randomUUID();
}

function respond(body: unknown, status: number, correlationId: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "X-Correlation-Id": correlationId,
      "X-Api-Version": API_VERSION,
    },
  });
}

// -------------------- Route handlers --------------------

async function handleHealth() {
  return { ok: true, version: API_VERSION, ts: new Date().toISOString() };
}

async function handleMe(caller: Caller) {
  if (caller.kind === "anon" || !caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const { data: profile } = await admin
    .from("profiles")
    .select("id, email, full_name, avatar_url")
    .eq("id", caller.userId)
    .maybeSingle();
  return {
    caller_kind: caller.kind,
    api_key_id: caller.apiKeyId ?? null,
    scopes: caller.scopes ?? [],
    profile,
  };
}

const ListToolsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
  category_id: z.string().uuid().optional(),
  is_ai: z.enum(["true", "false"]).optional(),
});

async function handleListTools(url: URL) {
  const parsed = ListToolsQuery.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ServiceException({
      code: "bad_request",
      message: "Invalid query",
      details: parsed.error.flatten().fieldErrors,
    });
  }
  const q = parsed.data;
  let query = admin
    .from("tools")
    .select("slug, name, description, category_id, is_ai, is_featured, is_popular", { count: "exact" })
    .eq("status", "published")
    .order("name")
    .range(q.offset, q.offset + q.limit - 1);
  if (q.category_id) query = query.eq("category_id", q.category_id);
  if (q.is_ai) query = query.eq("is_ai", q.is_ai === "true");
  const { data, error, count } = await query;
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  return { items: data ?? [], meta: { total: count ?? 0, limit: q.limit, offset: q.offset } };
}

async function handleGetTool(slug: string) {
  const { data, error } = await admin
    .from("tools")
    .select("slug, name, description, category_id, is_ai, is_featured, is_popular, tags, schema_jsonb, updated_at")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  if (!data) throw new ServiceException({ code: "not_found", message: `Tool '${slug}' not found` });
  return data;
}

const EmitEventBody = z.object({
  event_name: z.string().min(1).max(120),
  aggregate_type: z.string().max(80).optional(),
  aggregate_id: z.string().max(160).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

async function handleEmitEvent(req: Request, caller: Caller, correlationId: string) {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const bodyJson = await req.json().catch(() => null);
  const parsed = EmitEventBody.safeParse(bodyJson);
  if (!parsed.success) {
    throw new ServiceException({
      code: "bad_request",
      message: "Invalid body",
      details: parsed.error.flatten().fieldErrors,
    });
  }
  const body = parsed.data;
  const idKey = req.headers.get("x-idempotency-key");
  if (idKey) {
    const claim = await claimIdempotency<{ event_id: string }>({
      key: idKey,
      scope: `rest-v1:events:${caller.userId}`,
      request: body,
      userId: caller.userId,
    });
    if (claim.replay) {
      return { replayed: true, ...(claim.response ?? {}), correlation_id: correlationId };
    }
    await emitEvent({
      eventName: body.event_name,
      aggregateType: body.aggregate_type,
      aggregateId: body.aggregate_id,
      payload: body.payload ?? {},
      actorId: caller.userId,
    });
    const response = { accepted: true, correlation_id: correlationId };
    await completeIdempotency({ key: idKey, scope: `rest-v1:events:${caller.userId}`, response });
    return response;
  }
  await emitEvent({
    eventName: body.event_name,
    aggregateType: body.aggregate_type,
    aggregateId: body.aggregate_id,
    payload: body.payload ?? {},
    actorId: caller.userId,
  });
  return { accepted: true, correlation_id: correlationId };
}

// -------------------- OpenAPI --------------------

function openApiDoc() {
  return {
    openapi: "3.1.0",
    info: { title: "DocTools REST API", version: API_VERSION },
    servers: [{ url: `/functions/v1/rest-v1` }],
    paths: {
      "/v1/health": { get: { summary: "Liveness", responses: { "200": { description: "OK" } } } },
      "/v1/me": {
        get: {
          summary: "Current caller",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          responses: { "200": { description: "Caller profile" }, "401": { description: "Unauthorized" } },
        },
      },
      "/v1/tools": {
        get: {
          summary: "List published tools",
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
            { name: "offset", in: "query", schema: { type: "integer", minimum: 0 } },
            { name: "category_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "is_ai", in: "query", schema: { type: "string", enum: ["true", "false"] } },
          ],
          responses: { "200": { description: "OK" } },
        },
      },
      "/v1/tools/{slug}": {
        get: {
          summary: "Fetch a published tool by slug",
          parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "OK" }, "404": { description: "Not found" } },
        },
      },
      "/v1/events": {
        post: {
          summary: "Emit a domain event",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["event_name"],
                  properties: {
                    event_name: { type: "string", maxLength: 120 },
                    aggregate_type: { type: "string" },
                    aggregate_id: { type: "string" },
                    payload: { type: "object" },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Accepted" }, "409": { description: "Conflict" } },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        apiKey: { type: "http", scheme: "bearer" },
      },
    },
  };
}

// -------------------- Router --------------------

function extractPath(url: URL): string {
  const raw = url.pathname.replace(/^.*\/rest-v1/, "");
  return (raw || "/").replace(/\/+$/, "") || "/";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const correlationId = req.headers.get("x-correlation-id") ?? newCorrelationId();
  const url = new URL(req.url);
  const path = extractPath(url);

  try {
    // Public routes bypass caller resolution
    if (req.method === "GET" && (path === "/v1/health" || path === "/")) {
      return respond(envelope(await handleHealth()), 200, correlationId);
    }
    if (req.method === "GET" && (path === "/v1/openapi.json" || path === "/openapi.json")) {
      return respond(openApiDoc(), 200, correlationId);
    }

    const caller = await resolveCaller(req);
    const allowed = await rateLimit(`rest-v1:${caller.bucketKey}`, caller.rateLimit, 60);
    if (!allowed) {
      throw new ServiceException({ code: "rate_limited", message: "Rate limit exceeded" });
    }

    let result: unknown;
    if (req.method === "GET" && path === "/v1/me") {
      result = await handleMe(caller);
    } else if (req.method === "GET" && path === "/v1/tools") {
      const r = await handleListTools(url);
      const body = envelope(r.items, r.meta);
      log("info", "rest-v1", "req", { path, caller: caller.kind, correlationId });
      return respond(body, 200, correlationId);
    } else if (req.method === "GET" && path.startsWith("/v1/tools/")) {
      const slug = decodeURIComponent(path.slice("/v1/tools/".length));
      result = await handleGetTool(slug);
    } else if (req.method === "POST" && path === "/v1/events") {
      result = await handleEmitEvent(req, caller, correlationId);
    } else {
      throw new ServiceException({ code: "not_found", message: `No route for ${req.method} ${path}` });
    }

    log("info", "rest-v1", "req", { path, method: req.method, caller: caller.kind, correlationId });
    return respond(envelope(result), 200, correlationId);
  } catch (err) {
    if (err instanceof ServiceException) {
      const status = { bad_request: 400, unauthorized: 401, forbidden: 403, not_found: 404, conflict: 409, rate_limited: 429, internal: 500 }[err.code];
      return respond({ error: { code: err.code, message: err.message, details: err.details }, meta: { correlation_id: correlationId } }, status, correlationId);
    }
    log("error", "rest-v1", "unhandled", { correlationId, message: (err as Error).message });
    return respond({ error: { code: "internal", message: "Internal error" }, meta: { correlation_id: correlationId } }, 500, correlationId);
  }
});
