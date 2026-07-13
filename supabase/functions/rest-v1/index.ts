// Wave 3 | rest-v1 dispatcher.
//
// This file is intentionally thin. Each bounded context lives in its own
// module under `_shared/rest-v1/*`:
//   - caller.ts        auth resolution (anon | user | api key)
//   - pagination.ts    cursor + field-selection helpers
//   - routes-me.ts     identity context
//   - routes-tools.ts  catalog context (cursor pagination + ?fields=)
//   - routes-events.ts events context (idempotent domain events)
//   - openapi.ts       OpenAPI 3.1 descriptor
//
// Route surface:
//   GET  /v1/health           - liveness (public)
//   GET  /v1/openapi.json     - OpenAPI descriptor (public)
//   GET  /v1/me               - current caller
//   GET  /v1/tools            - list published tools (cursor paginated)
//   GET  /v1/tools/:slug      - fetch one published tool
//   POST /v1/events           - emit a domain event

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { ServiceException, log } from "../_shared/service.ts";
import { problemResponse } from "../_shared/problem.ts";
import { rateLimit } from "../_shared/rate-limit.ts";
import { resolveCaller, type Caller } from "../_shared/rest-v1/caller.ts";
import { handleMe } from "../_shared/rest-v1/routes-me.ts";
import { handleListTools, handleGetTool } from "../_shared/rest-v1/routes-tools.ts";
import { handleEmitEvent } from "../_shared/rest-v1/routes-events.ts";
import { handleReplayDelivery, matchReplayDeliveryPath } from "../_shared/rest-v1/routes-webhooks.ts";
import {
  handleListOrgs,
  handleGetOrg,
  handleListWorkspaces,
  handleGetWorkspace,
  matchOrgPath,
  matchWorkspacePath,
} from "../_shared/rest-v1/routes-orgs.ts";
import {
  handleListCollections,
  handleGetCollection,
  matchCollectionPath,
} from "../_shared/rest-v1/routes-collections.ts";
import { handleListAIRuns, handleGetAIRun, matchAIRunPath } from "../_shared/rest-v1/routes-ai-runs.ts";
import {
  handleListWebhooks,
  handleCreateWebhook,
  handleDeleteWebhook,
  matchWebhookPath,
} from "../_shared/rest-v1/routes-webhooks-mgmt.ts";
import { openApiDoc, API_VERSION } from "../_shared/rest-v1/openapi.ts";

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

function extractPath(url: URL): string {
  const raw = url.pathname.replace(/^.*\/rest-v1/, "");
  return (raw || "/").replace(/\/+$/, "") || "/";
}

const HTTP_STATUS = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  internal: 500,
} as const;

type Route = {
  method: "GET" | "POST" | "DELETE";
  match: (path: string) => boolean;
  public?: boolean;
  handle: (ctx: { req: Request; url: URL; path: string; caller: Caller; correlationId: string }) => Promise<{
    body: unknown;
    envelope?: boolean;
    meta?: Record<string, unknown>;
  }>;
};
    body: unknown;
    envelope?: boolean;
    meta?: Record<string, unknown>;
  }>;
};

const routes: Route[] = [
  {
    method: "GET",
    public: true,
    match: (p) => p === "/v1/health" || p === "/",
    handle: async () => ({
      body: { ok: true, version: API_VERSION, ts: new Date().toISOString() },
      envelope: true,
    }),
  },
  {
    method: "GET",
    public: true,
    match: (p) => p === "/v1/openapi.json" || p === "/openapi.json",
    handle: async () => ({ body: openApiDoc(), envelope: false }),
  },
  {
    method: "GET",
    match: (p) => p === "/v1/me",
    handle: async ({ caller }) => ({ body: await handleMe(caller), envelope: true }),
  },
  {
    method: "GET",
    match: (p) => p === "/v1/tools",
    handle: async ({ url }) => {
      const r = await handleListTools(url);
      return { body: r.items, envelope: true, meta: r.meta };
    },
  },
  {
    method: "GET",
    match: (p) => p.startsWith("/v1/tools/"),
    handle: async ({ url, path }) => {
      const slug = decodeURIComponent(path.slice("/v1/tools/".length));
      return { body: await handleGetTool(slug, url), envelope: true };
    },
  },
  {
    method: "POST",
    match: (p) => p === "/v1/events",
    handle: async ({ req, caller, correlationId }) => ({
      body: await handleEmitEvent(req, caller, correlationId),
      envelope: true,
    }),
  },
  {
    method: "POST",
    match: (p) => matchReplayDeliveryPath(p) !== null,
    handle: async ({ path, caller }) => {
      const id = matchReplayDeliveryPath(path)!;
      return { body: await handleReplayDelivery(id, caller), envelope: true };
    },
  },
  // -------- Wave 1 additions --------
  {
    method: "GET",
    match: (p) => p === "/v1/orgs",
    handle: async ({ url, caller }) => {
      const r = await handleListOrgs(url, caller);
      return { body: r.items, envelope: true, meta: r.meta };
    },
  },
  {
    method: "GET",
    match: (p) => matchOrgPath(p) !== null,
    handle: async ({ path, caller }) => ({
      body: await handleGetOrg(matchOrgPath(path)!, caller),
      envelope: true,
    }),
  },
  {
    method: "GET",
    match: (p) => p === "/v1/workspaces",
    handle: async ({ url, caller }) => {
      const r = await handleListWorkspaces(url, caller);
      return { body: r.items, envelope: true, meta: r.meta };
    },
  },
  {
    method: "GET",
    match: (p) => matchWorkspacePath(p) !== null,
    handle: async ({ path, caller }) => ({
      body: await handleGetWorkspace(matchWorkspacePath(path)!, caller),
      envelope: true,
    }),
  },
  {
    method: "GET",
    public: true,
    match: (p) => p === "/v1/collections",
    handle: async ({ url, caller }) => {
      const r = await handleListCollections(url, caller);
      return { body: r.items, envelope: true, meta: r.meta };
    },
  },
  {
    method: "GET",
    public: true,
    match: (p) => matchCollectionPath(p) !== null,
    handle: async ({ path, caller }) => ({
      body: await handleGetCollection(matchCollectionPath(path)!, caller),
      envelope: true,
    }),
  },
  {
    method: "GET",
    match: (p) => p === "/v1/ai/runs",
    handle: async ({ url, caller }) => {
      const r = await handleListAIRuns(url, caller);
      return { body: r.items, envelope: true, meta: r.meta };
    },
  },
  {
    method: "GET",
    match: (p) => matchAIRunPath(p) !== null,
    handle: async ({ path, url, caller }) => ({
      body: await handleGetAIRun(matchAIRunPath(path)!, url, caller),
      envelope: true,
    }),
  },
  {
    method: "GET",
    match: (p) => p === "/v1/webhooks",
    handle: async ({ url, caller }) => {
      const r = await handleListWebhooks(url, caller);
      return { body: r.items, envelope: true, meta: r.meta };
    },
  },
  {
    method: "POST",
    match: (p) => p === "/v1/webhooks",
    handle: async ({ req, caller }) => ({
      body: await handleCreateWebhook(req, caller),
      envelope: true,
    }),
  },
  {
    method: "DELETE",
    match: (p) => matchWebhookPath(p) !== null,
    handle: async ({ path, caller }) => ({
      body: await handleDeleteWebhook(matchWebhookPath(path)!, caller),
      envelope: true,
    }),
  },
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const correlationId = req.headers.get("x-correlation-id") ?? newCorrelationId();
  const url = new URL(req.url);
  const path = extractPath(url);

  try {
    const route = routes.find((r) => r.method === req.method && r.match(path));
    if (!route) {
      throw new ServiceException({ code: "not_found", message: `No route for ${req.method} ${path}` });
    }

    let caller: Caller = { kind: "anon", userId: null, rateLimit: 30, bucketKey: "public" };
    if (!route.public) {
      caller = await resolveCaller(req);
      const allowed = await rateLimit(`rest-v1:${caller.bucketKey}`, caller.rateLimit, 60);
      if (!allowed) {
        throw new ServiceException({ code: "rate_limited", message: "Rate limit exceeded" });
      }
    }

    const result = await route.handle({ req, url, path, caller, correlationId });
    log("info", "rest-v1", "req", { path, method: req.method, caller: caller.kind, correlationId });
    const body = result.envelope === false ? result.body : envelope(result.body, result.meta);
    return respond(body, 200, correlationId);
  } catch (err) {
    const headers = {
      ...corsHeaders,
      "X-Correlation-Id": correlationId,
      "X-Api-Version": API_VERSION,
    };
    if (err instanceof ServiceException) {
      return problemResponse(
        {
          code: err.code as any,
          detail: err.message,
          instance: path,
          extensions: {
            correlation_id: correlationId,
            ...(err.details ? { errors: err.details } : {}),
          },
        },
        headers,
      );
    }
    log("error", "rest-v1", "unhandled", { correlationId, message: (err as Error).message });
    return problemResponse(
      {
        code: "internal",
        detail: "Internal error",
        instance: path,
        extensions: { correlation_id: correlationId },
      },
      headers,
    );
  }
});
