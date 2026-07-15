// Execution Engine single entrypoint.
// Routes:
//   POST   /execution-run                 -> create execution
//   POST   /execution-run/v1/executions   -> create execution (canonical)
//   GET    /execution-run/v1/executions              -> list (cursor pagination)
//   GET    /execution-run/v1/executions/:id          -> status
//   GET    /execution-run/v1/executions/:id/result   -> result artifact ref
//   GET    /execution-run/v1/executions/:id/logs     -> event log
//   POST   /execution-run/v1/executions/:id/cancel   -> cancel
//   POST   /execution-run/v1/executions/:id/retry    -> retry
//
// Every response carries X-Correlation-Id. Errors are RFC 7807.
import { corsHeaders } from "../_shared/cors.ts";
import { problemResponse } from "../_shared/problem.ts";
import { makeClients, validate, type ValidationError } from "../_shared/execution/validate.ts";
import { getToolSchema } from "../_shared/execution/registry.ts";

const HDR_CORR = "X-Correlation-Id";
const HDR_IDEMP = "Idempotency-Key";

function withHeaders(extra: Record<string, string> = {}) {
  return { ...corsHeaders, "Content-Type": "application/json", ...extra };
}

function problem(err: ValidationError, corrId: string) {
  const map: Record<ValidationError["code"], any> = {
    unauthorized: "unauthorized",
    forbidden: "forbidden",
    not_found: "not_found",
    unprocessable: "unprocessable",
    rate_limited: "rate_limited",
    conflict: "conflict",
    bad_request: "bad_request",
    quota_exceeded: "quota_exceeded",
  };
  return problemResponse(
    {
      code: map[err.code],
      title: err.title,
      detail: err.detail,
      extensions: { correlation_id: corrId, ...(err.extensions ?? {}) },
    },
    { ...corsHeaders, [HDR_CORR]: corrId },
  );
}

function newCorrId() {
  return crypto.randomUUID();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const url = new URL(req.url);
  const corrId = req.headers.get(HDR_CORR) ?? newCorrId();
  const path = url.pathname.replace(/^.*\/execution-run/, "") || "/";

  // Public health endpoint (Wave 7)
  if (req.method === "GET" && (path === "/health" || path === "/v1/health")) {
    return new Response(
      JSON.stringify({ status: "ok", service: "execution-engine", version: "1.0.0", time: new Date().toISOString() }),
      { headers: withHeaders({ [HDR_CORR]: corrId }) },
    );
  }

  try {
    const { supabase, serviceClient } = makeClients(req);
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth?.user?.id;
    if (!userId) return problem({ code: "unauthorized", title: "Auth required" }, corrId);

    // --- POST create ---
    if (req.method === "POST" && (path === "/" || path === "/v1/executions")) {
      return await handleCreate(req, { supabase, serviceClient, userId, corrId });
    }

    // --- GET list ---
    if (req.method === "GET" && path === "/v1/executions") {
      return await handleList(url, { serviceClient, userId, corrId });
    }

    // --- SSE stream route ---
    const sm = path.match(/^\/v1\/executions\/([0-9a-f-]{36})\/logs\/stream$/i);
    if (req.method === "GET" && sm) {
      return handleLogsStream(sm[1], { serviceClient, userId, corrId });
    }

    // --- item routes ---
    const m = path.match(/^\/v1\/executions\/([0-9a-f-]{36})(\/(result|logs|cancel|retry))?$/i);
    if (m) {
      const id = m[1];
      const sub = m[3];
      if (req.method === "GET" && !sub) return handleGet(id, { serviceClient, userId, corrId });
      if (req.method === "GET" && sub === "result") return handleResult(id, { serviceClient, userId, corrId });
      if (req.method === "GET" && sub === "logs") return handleLogs(id, url, { serviceClient, userId, corrId });
      if (req.method === "POST" && sub === "cancel") return handleCancel(id, { serviceClient, userId, corrId });
      if (req.method === "POST" && sub === "retry") return handleRetry(id, { serviceClient, userId, corrId });
    }

    return problem({ code: "not_found", title: "Route not found" }, corrId);
  } catch (e) {
    console.error("[execution-run]", corrId, e);
    return problemResponse(
      { code: "internal", title: "Internal error", extensions: { correlation_id: corrId } },
      { ...corsHeaders, [HDR_CORR]: corrId },
    );
  }
});

// ------------------------------------------------------------
async function handleCreate(
  req: Request,
  ctx: { supabase: any; serviceClient: any; userId: string; corrId: string },
) {
  const idempKey = req.headers.get(HDR_IDEMP);
  let body: any;
  try { body = await req.json(); } catch { return problem({ code: "bad_request", title: "Invalid JSON" }, ctx.corrId); }

  const { tool_slug, tool_version, params, priority, tenant_id, correlation_id } = body ?? {};
  const correlationId = correlation_id ?? ctx.corrId;

  if (!tool_slug || typeof tool_slug !== "string") {
    return problem({ code: "bad_request", title: "tool_slug required" }, correlationId);
  }
  if (!params || typeof params !== "object") {
    return problem({ code: "bad_request", title: "params required" }, correlationId);
  }

  // Idempotency replay
  if (idempKey) {
    const { data: existing } = await ctx.serviceClient
      .from("tool_executions")
      .select("id")
      .eq("user_id", ctx.userId)
      .eq("idempotency_key", idempKey)
      .maybeSingle();
    if (existing) {
      return new Response(JSON.stringify({ id: existing.id, replayed: true }), {
        status: 200,
        headers: withHeaders({ [HDR_CORR]: correlationId }),
      });
    }
  }

  const result = await validate({
    ctx: {
      supabase: ctx.supabase,
      serviceClient: ctx.serviceClient,
      userId: ctx.userId,
      tenantId: tenant_id ?? null,
      toolSlug: tool_slug,
      params,
      correlationId,
    },
    getToolSchema,
  });
  if (!result.ok) {
    // Wave 2: notify user on quota_exceeded via in-app dispatch job
    if (result.error.code === "quota_exceeded") {
      try {
        await ctx.serviceClient.from("notification_dispatch_jobs").insert({
          user_id: ctx.userId,
          template_slug: "execution_quota_exceeded",
          channel: "inapp",
          recipient: ctx.userId,
          variables: { tool_slug, ...(result.error.extensions ?? {}) },
        });
      } catch (_) { /* non-fatal */ }
    }
    return problem(result.error, correlationId);
  }

  const { tool, parsedInput, tenantId, cacheHit, cacheKey, paramsHash, duplicate } = result.value;

  // Wave 2: duplicate-detection short-circuit — reuse the existing execution
  if (duplicate) {
    return new Response(
      JSON.stringify({ id: duplicate.executionId, status: duplicate.status, duplicate: true }),
      { status: 200, headers: withHeaders({ [HDR_CORR]: correlationId, "X-Duplicate": "HIT" }) },
    );
  }

  // Cache hit short-circuit (Wave 6) — record a synthetic succeeded execution
  if (cacheHit) {
    const { data: exec } = await ctx.serviceClient
      .from("tool_executions")
      .insert({
        tool_slug: tool.slug,
        tool_version: tool_version ?? tool.version,
        status: "succeeded",
        priority: priority ?? "realtime",
        params: parsedInput,
        user_id: ctx.userId,
        tenant_id: tenantId,
        idempotency_key: idempKey,
        correlation_id: correlationId,
        result_ref: cacheHit.resultRef,
        started_at: new Date().toISOString(),
        finished_at: new Date().toISOString(),
        metadata: { cache_hit: true, cache_key: cacheHit.cacheKey, params_hash: paramsHash },
      })
      .select("id, status, tool_slug, tool_version, priority, created_at, result_ref")
      .single();
    return new Response(
      JSON.stringify({ ...exec, cached: true, result: cacheHit.result }),
      { status: 200, headers: withHeaders({ [HDR_CORR]: correlationId, "X-Cache": "HIT" }) },
    );
  }

  const { data: exec, error } = await ctx.serviceClient
    .from("tool_executions")
    .insert({
      tool_slug: tool.slug,
      tool_version: tool_version ?? tool.version,
      status: "queued",
      priority: priority ?? "normal",
      params: parsedInput,
      user_id: ctx.userId,
      tenant_id: tenantId,
      idempotency_key: idempKey,
      correlation_id: correlationId,
      metadata: { ...(cacheKey ? { cache_key: cacheKey } : {}), ...(paramsHash ? { params_hash: paramsHash } : {}) },
    })
    .select("id, status, tool_slug, tool_version, priority, created_at")
    .single();
  if (error) {
    return problemResponse(
      { code: "internal", title: "Failed to create execution", detail: error.message },
      { ...corsHeaders, [HDR_CORR]: correlationId },
    );
  }

  await ctx.serviceClient.from("execution_events").insert({
    execution_id: exec.id,
    event_type: "execution.queued",
    payload: { tool_slug: tool.slug, priority: priority ?? "normal" },
  });
  await ctx.serviceClient.from("execution_jobs").insert({
    execution_id: exec.id,
    queue: priority ?? "normal",
    priority: priority ?? "normal",
    status: "pending",
    payload: { tool_slug: tool.slug, params: parsedInput, cache_key: cacheKey ?? null },
  });

  return new Response(JSON.stringify(exec), {
    status: 201,
    headers: withHeaders({ [HDR_CORR]: correlationId, Location: `/v1/executions/${exec.id}`, "X-Cache": "MISS" }),
  });
}

async function handleList(url: URL, ctx: { serviceClient: any; userId: string; corrId: string }) {
  const limit = Math.min(100, Number(url.searchParams.get("limit") ?? 20));
  const cursor = url.searchParams.get("cursor");
  const status = url.searchParams.get("status");
  const toolSlug = url.searchParams.get("tool_slug");

  let q = ctx.serviceClient
    .from("tool_executions")
    .select("id, tool_slug, tool_version, status, priority, created_at, updated_at, finished_at")
    .eq("user_id", ctx.userId)
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (status) q = q.eq("status", status);
  if (toolSlug) q = q.eq("tool_slug", toolSlug);
  if (cursor) q = q.lt("created_at", cursor);

  const { data, error } = await q;
  if (error) return problem({ code: "bad_request", title: error.message }, ctx.corrId);

  const items = (data ?? []).slice(0, limit);
  const nextCursor = (data?.length ?? 0) > limit ? items[items.length - 1].created_at : null;
  return new Response(JSON.stringify({ items, next_cursor: nextCursor }), {
    headers: withHeaders({ [HDR_CORR]: ctx.corrId }),
  });
}

async function handleGet(id: string, ctx: { serviceClient: any; userId: string; corrId: string }) {
  const { data, error } = await ctx.serviceClient
    .from("tool_executions")
    .select("*")
    .eq("id", id)
    .eq("user_id", ctx.userId)
    .maybeSingle();
  if (error) return problem({ code: "bad_request", title: error.message }, ctx.corrId);
  if (!data) return problem({ code: "not_found", title: "Execution not found" }, ctx.corrId);
  return new Response(JSON.stringify(data), { headers: withHeaders({ [HDR_CORR]: ctx.corrId }) });
}

async function handleResult(id: string, ctx: { serviceClient: any; userId: string; corrId: string }) {
  const { data: exec } = await ctx.serviceClient
    .from("tool_executions")
    .select("id, status, result_ref, error")
    .eq("id", id).eq("user_id", ctx.userId).maybeSingle();
  if (!exec) return problem({ code: "not_found", title: "Execution not found" }, ctx.corrId);
  if (!["succeeded", "failed"].includes(exec.status)) {
    return problem({ code: "conflict", title: `Execution ${exec.status}`, extensions: { status: exec.status } }, ctx.corrId);
  }
  const { data: artifacts } = await ctx.serviceClient
    .from("execution_artifacts")
    .select("id, kind, storage_bucket, storage_key, mime, bytes, checksum, expires_at")
    .eq("execution_id", id);
  return new Response(
    JSON.stringify({ status: exec.status, result_ref: exec.result_ref, error: exec.error, artifacts: artifacts ?? [] }),
    { headers: withHeaders({ [HDR_CORR]: ctx.corrId }) },
  );
}

async function handleLogs(id: string, url: URL, ctx: { serviceClient: any; userId: string; corrId: string }) {
  const { data: exec } = await ctx.serviceClient
    .from("tool_executions").select("id").eq("id", id).eq("user_id", ctx.userId).maybeSingle();
  if (!exec) return problem({ code: "not_found", title: "Execution not found" }, ctx.corrId);
  const limit = Math.min(500, Number(url.searchParams.get("limit") ?? 200));
  const { data } = await ctx.serviceClient
    .from("execution_events")
    .select("id, event_type, payload, created_at")
    .eq("execution_id", id)
    .order("created_at", { ascending: true })
    .limit(limit);
  return new Response(JSON.stringify({ items: data ?? [] }), {
    headers: withHeaders({ [HDR_CORR]: ctx.corrId }),
  });
}

async function handleCancel(id: string, ctx: { serviceClient: any; userId: string; corrId: string }) {
  const { data: exec } = await ctx.serviceClient
    .from("tool_executions").select("id, status").eq("id", id).eq("user_id", ctx.userId).maybeSingle();
  if (!exec) return problem({ code: "not_found", title: "Execution not found" }, ctx.corrId);
  if (["succeeded", "failed", "canceled", "dead_lettered"].includes(exec.status)) {
    return problem({ code: "conflict", title: `Cannot cancel ${exec.status}` }, ctx.corrId);
  }
  await ctx.serviceClient.from("tool_executions").update({ status: "canceled", finished_at: new Date().toISOString() }).eq("id", id);
  await ctx.serviceClient.from("execution_events").insert({ execution_id: id, event_type: "execution.canceled", payload: {} });
  await ctx.serviceClient.from("execution_jobs").update({ status: "done" }).eq("execution_id", id).eq("status", "pending");
  return new Response(JSON.stringify({ id, status: "canceled" }), { headers: withHeaders({ [HDR_CORR]: ctx.corrId }) });
}

async function handleRetry(id: string, ctx: { serviceClient: any; userId: string; corrId: string }) {
  const { data: exec } = await ctx.serviceClient
    .from("tool_executions").select("*").eq("id", id).eq("user_id", ctx.userId).maybeSingle();
  if (!exec) return problem({ code: "not_found", title: "Execution not found" }, ctx.corrId);
  if (!["failed", "dead_lettered", "canceled", "timed_out"].includes(exec.status)) {
    return problem({ code: "conflict", title: `Cannot retry ${exec.status}` }, ctx.corrId);
  }
  const { data: retry } = await ctx.serviceClient
    .from("tool_executions")
    .insert({
      tool_slug: exec.tool_slug,
      tool_version: exec.tool_version,
      status: "queued",
      priority: exec.priority,
      params: exec.params,
      user_id: ctx.userId,
      tenant_id: exec.tenant_id,
      correlation_id: exec.correlation_id,
      parent_execution_id: exec.id,
      attempt: (exec.attempt ?? 1) + 1,
    })
    .select("id").single();
  await ctx.serviceClient.from("execution_retries").insert({
    execution_id: exec.id,
    attempt: (exec.attempt ?? 1) + 1,
    reason: "manual",
  });
  await ctx.serviceClient.from("execution_jobs").insert({
    execution_id: retry.id,
    queue: exec.priority,
    priority: exec.priority,
    status: "pending",
    payload: { tool_slug: exec.tool_slug, params: exec.params },
  });
  return new Response(JSON.stringify({ id: retry.id, status: "queued" }), {
    status: 201,
    headers: withHeaders({ [HDR_CORR]: ctx.corrId }),
  });
}

async function handleLogsStream(id: string, ctx: { serviceClient: any; userId: string; corrId: string }) {
  const { data: exec } = await ctx.serviceClient
    .from("tool_executions").select("id, status").eq("id", id).eq("user_id", ctx.userId).maybeSingle();
  if (!exec) return problem({ code: "not_found", title: "Execution not found" }, ctx.corrId);

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
      let lastSeen = new Date(0).toISOString();
      let done = false;

      const tick = async () => {
        try {
          const { data } = await ctx.serviceClient
            .from("execution_events")
            .select("id, event_type, payload, created_at")
            .eq("execution_id", id)
            .gt("created_at", lastSeen)
            .order("created_at", { ascending: true })
            .limit(100);
          for (const row of data ?? []) {
            send(row);
            lastSeen = row.created_at;
            if (["execution.succeeded","execution.canceled","execution.dead_lettered"].includes(row.event_type)) {
              done = true;
            }
          }
        } catch (e) {
          send({ event_type: "stream.error", payload: { message: String(e) } });
        }
      };

      send({ event_type: "stream.open", payload: { status: exec.status } });
      const iv = setInterval(async () => {
        if (done) { clearInterval(iv); controller.close(); return; }
        await tick();
      }, 1500);
      // Safety timeout: 10 min
      setTimeout(() => { clearInterval(iv); try { controller.close(); } catch {} }, 10 * 60_000);
    },
  });

  return new Response(stream, {
    headers: {
      ...corsHeaders,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      [HDR_CORR]: ctx.corrId,
    },
  });
}
