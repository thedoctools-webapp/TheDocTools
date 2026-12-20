// Wave A | Enterprise AI Platform gateway (transparent front-door).
//
// Every AI request in TheDocTools SHOULD flow through this function.
// For Wave A the gateway is deliberately minimal: it authenticates,
// deducts AI credits, dispatches to Lovable AI Gateway, and logs
// the full request lifecycle to `ai_runs` with an OTel-shaped trace.
// Routing, moderation, and semantic caching land in later waves.

import { generateText, streamText, convertToCoreMessages, type UIMessage } from "npm:ai@4.3.19";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayResponseHeaders,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
  LOVABLE_AIG_RUN_ID_HEADER,
} from "../_shared/ai-gateway.ts";
import { createOtelLogger, parseTraceparent } from "../_shared/logger.ts";
import { moderatePrompt } from "../_shared/ai/moderation.ts";
import { computeCacheKey, isCacheable, readCache, writeCache } from "../_shared/ai/cache.ts";
import { resolveModelChain, isRetryableAiError } from "../_shared/ai/router.ts";
import { enforceTenantBudget } from "../_shared/ai/budget.ts";
import { resolveExperiment, type ExperimentAssignment } from "../_shared/ai/experiments.ts";
import { retrieveContext, type RetrievedChunk } from "../_shared/ai/rag.ts";
import { redactPii, type PiiFinding } from "../_shared/ai/redact.ts";
import { hasOnlyUserAssistantRoles } from "../_shared/ai-message-validation.ts";
import { endsWithUserMessage, hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";
import { activeRoles } from "../_shared/active-roles.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-request-id, traceparent",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers":
    "X-Request-Id, X-AI-Run-Id, X-Lovable-AIG-Run-ID",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const DEFAULT_MODEL = "google/gemini-2.5-flash";
const CREDIT_COST_PER_REQUEST = 1;

interface GatewayRequestBody {
  operation?: "chat" | "generate";
  messages?: UIMessage[];
  prompt?: string;
  system?: string;
  model?: string;
  stream?: boolean;
  tool_slug?: string;
  tenant_id?: string;
  metadata?: Record<string, unknown>;
  /** Wave B: resolve system + user prompt from ai_prompts registry. */
  prompt_slug?: string;
  prompt_version?: number;
  variables?: Record<string, string | number | boolean | null>;
  /** Wave G: retrieval-augmented generation. */
  rag?: {
    collection_slug: string;
    query?: string;
    top_k?: number;
    min_similarity?: number;
  };
  /** Wave J: PII guardrails. */
  safety?: {
    /** Redact PII in system+prompt/messages before sending upstream. Default true. */
    redact_input?: boolean;
    /** Redact PII in the model's response text before returning. Default false. */
    redact_output?: boolean;
    /** Reject the request when PII is detected. Default false. */
    block_on_pii?: boolean;
  };
}

/** Substitute `{{name}}` placeholders. Missing variables become empty strings. */
function renderTemplate(tpl: string, vars: Record<string, unknown>): string {
  return tpl.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
    const v = vars[k];
    return v === undefined || v === null ? "" : String(v);
  });
}

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, { status: 405 });

  const traceCtx = parseTraceparent(req.headers.get("traceparent"));
  const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
  const logger = createOtelLogger({
    serviceName: "ai-gateway",
    traceId: traceCtx.traceId,
    spanId: traceCtx.spanId,
    attributes: { request_id: requestId },
  });

  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) {
    logger.error("missing_lovable_api_key");
    return json({ error: "missing_lovable_api_key" }, { status: 500 });
  }

  // ── AuthN ──────────────────────────────────────────────────────────────
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, { status: 401 });
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data: authData, error: authErr } = await admin.auth.getUser(authHeader.slice(7));
  if (authErr || !authData.user) return json({ error: "unauthorized" }, { status: 401 });
  const userId = authData.user.id;
  const roleRows = await activeRoles(admin, userId);
  // Admin-only powers here (own instructions, tenant scope, draft prompts) need
  // the admin role and a two-factor session, like the admin screens.
  const isPlatformAdmin = hasVerifiedAdminSession(
    (roleRows ?? []).some((row) => row.role === "admin" || row.role === "super_admin"),
    authHeader,
  );

  // ── Parse body ────────────────────────────────────────────────────────
  let body: GatewayRequestBody;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, { status: 400 }); }
  if (body.tenant_id && !isPlatformAdmin) {
    return json({ error: "tenant_scope_forbidden" }, { status: 403 });
  }
  const tenantId = isPlatformAdmin ? body.tenant_id ?? null : null;
  const operation = body.operation ?? (body.messages ? "chat" : "generate");

  // ── Wave B: resolve prompt from ai_prompts registry ───────────────────
  // ── Wave F: honor active A/B experiments when no explicit version given
  let resolvedSystem = isPlatformAdmin ? body.system : undefined;
  let resolvedPrompt = body.prompt;
  let promptRegistryId: string | null = null;
  let promptVersion: number | null = null;
  let experiment: ExperimentAssignment | null = null;
  if (body.prompt_slug) {
    let versionOverride = body.prompt_version ?? null;
    if (!versionOverride) {
      experiment = await resolveExperiment(admin, {
        promptSlug: body.prompt_slug,
        tenantId,
        userId,
      });
      if (experiment) versionOverride = experiment.version;
    }
    const q = admin
      .from("ai_prompts")
      .select("id, version, system_prompt, user_template, is_active")
      .eq("slug", body.prompt_slug);
    const { data: promptRow, error: promptErr } = versionOverride
      ? await q.eq("version", versionOverride).maybeSingle()
      : await q.eq("is_active", true).order("version", { ascending: false }).limit(1).maybeSingle();
    // A switched-off prompt is a draft: only an admin, or a running experiment
    // that selected it, may use it.
    const draftRefused = promptRow && !promptRow.is_active && !isPlatformAdmin && !experiment;
    if (promptErr || !promptRow || draftRefused) {
      return json({ error: "prompt_not_found", slug: body.prompt_slug }, { status: 404 });
    }
    const vars = body.variables ?? {};
    if (promptRow.system_prompt) resolvedSystem = renderTemplate(promptRow.system_prompt, vars);
    resolvedPrompt = renderTemplate(promptRow.user_template, vars);
    promptRegistryId = promptRow.id;
    promptVersion = promptRow.version;
  }

  if (operation === "chat" && !(hasOnlyUserAssistantRoles(body.messages) && endsWithUserMessage(body.messages))) {
    return json({ error: "messages_required" }, { status: 400 });
  }
  if (operation === "generate" && !resolvedPrompt) {
    return json({ error: "prompt_required" }, { status: 400 });
  }

  // ── Wave G: retrieval-augmented grounding ─────────────────────────────
  let ragChunks: RetrievedChunk[] = [];
  let ragCollectionId: string | null = null;
  if (body.rag?.collection_slug) {
    try {
      const queryText =
        body.rag.query ??
        resolvedPrompt ??
        (Array.isArray(body.messages)
          ? String(body.messages[body.messages.length - 1]?.content ?? "")
          : "");
      if (queryText && queryText.trim().length > 0) {
        const retrieved = await retrieveContext(admin, apiKey, {
          collection_slug: body.rag.collection_slug,
          query: queryText,
          top_k: body.rag.top_k,
          min_similarity: body.rag.min_similarity,
        }, { userId, isPlatformAdmin });
        ragChunks = retrieved.chunks;
        ragCollectionId = retrieved.collection_id;
        if (retrieved.context_block) {
          resolvedSystem = resolvedSystem
            ? `${retrieved.context_block}\n\n---\n\n${resolvedSystem}`
            : retrieved.context_block;
        }
      }
    } catch (err) {
      logger.warn("rag_retrieval_failed", {
        collection: body.rag.collection_slug,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }


  const requestedModel = body.model ?? null;
  const stream = body.stream ?? operation === "chat";
  const toolSlug = body.tool_slug ?? "ai.gateway.generic";
  // ── Wave D: resolve routing chain ─────────────────────────────────────
  const routing = await resolveModelChain(admin, {
    tenantId,
    toolSlug,
    requestedModel,
    fallbackDefault: DEFAULT_MODEL,
  });
  const modelChain = routing.chain.length > 0 ? routing.chain : [DEFAULT_MODEL];
  const primaryModel = modelChain[0];

  // ── Moderation (Wave C) ───────────────────────────────────────────────
  const mod = moderatePrompt({
    system: resolvedSystem,
    prompt: resolvedPrompt,
    messages: body.messages as Array<{ role?: string; content?: unknown }> | undefined,
  });
  if (!mod.allowed) {
    await admin.from("ai_moderation_events").insert({
      user_id: userId,
      tool_slug: toolSlug,
      reason: mod.reason ?? "policy_violation",
      matched_rule: mod.matched_rule ?? null,
      sample: mod.sample ?? null,
      severity: mod.severity ?? "block",
    }).then(() => undefined, () => undefined);
    logger.warn("moderation_blocked", { rule: mod.matched_rule, reason: mod.reason });
    return json({ error: "moderation_blocked", reason: mod.reason }, { status: 451 });
  }

  // ── Wave J: PII redaction guardrail ───────────────────────────────────
  const safetyCfg = {
    redact_input: body.safety?.redact_input ?? true,
    redact_output: body.safety?.redact_output ?? false,
    block_on_pii: body.safety?.block_on_pii ?? false,
  };
  const piiFindings: PiiFinding[] = [];
  const scan = (s: string | undefined | null) => {
    if (!s) return s;
    const r = redactPii(s);
    if (r.redacted) piiFindings.push(...r.findings);
    return safetyCfg.redact_input ? r.text : s;
  };
  resolvedSystem = scan(resolvedSystem) ?? undefined;
  resolvedPrompt = scan(resolvedPrompt) ?? undefined;
  if (Array.isArray(body.messages)) {
    body.messages = body.messages.map((m) => {
      if (typeof m?.content === "string") {
        return { ...m, content: scan(m.content) ?? "" } as UIMessage;
      }
      return m;
    });
  }
  if (piiFindings.length > 0) {
    const merged = new Map<string, PiiFinding>();
    for (const f of piiFindings) {
      const cur = merged.get(f.type);
      if (cur) cur.count += f.count;
      else merged.set(f.type, { ...f });
    }
    const summary = [...merged.values()];
    // Fire-and-forget audit entry per finding type.
    for (const f of summary) {
      admin.from("ai_moderation_events").insert({
        user_id: userId,
        tool_slug: toolSlug,
        reason: safetyCfg.block_on_pii ? "pii_blocked" : "pii_detected",
        matched_rule: `pii.${f.type}`,
        sample: f.sample ?? null,
        severity: safetyCfg.block_on_pii ? "block" : "info",
      }).then(() => undefined, () => undefined);
    }
    logger.info("pii_detected", { findings: summary, blocked: safetyCfg.block_on_pii });
    if (safetyCfg.block_on_pii) {
      return json(
        { error: "pii_detected", findings: summary },
        { status: 451 },
      );
    }
  }


  // ── Semantic cache lookup (Wave C, generate-only) ─────────────────────
  // Cache keys are computed against the primary model of the routing chain
  // so a fallback response is never served on a subsequent primary-model hit.
  const cacheLookup = {
    model: primaryModel,
    toolSlug,
    promptSlug: body.prompt_slug ?? null,
    promptVersion: promptVersion,
    system: resolvedSystem ?? null,
    prompt: resolvedPrompt ?? null,
  };
  const cacheable = operation === "generate" && !stream && isCacheable(cacheLookup);
  const cacheKey = cacheable ? await computeCacheKey(cacheLookup) : null;
  if (cacheKey) {
    const hit = await readCache(admin, cacheKey);
    if (hit) {
      logger.info("ai_cache_hit", { cache_key: cacheKey, tool_slug: toolSlug });
      return json(
        {
          ai_run_id: null,
          cached: true,
          text: hit.output.text,
          usage: { promptTokens: hit.tokens_in, completionTokens: hit.tokens_out },
          finish_reason: hit.output.finish_reason,
        },
        { headers: { "X-Request-Id": requestId, "X-AI-Cache": "hit" } },
      );
    }
  }

  // ── Wave E: tenant budget + rate limit enforcement ────────────────────
  const budget = await enforceTenantBudget(admin, {
    tenantId,
    toolSlug,
    credits: CREDIT_COST_PER_REQUEST,
  });
  if (!budget.allowed) {
    logger.warn("tenant_budget_denied", { tenant_id: tenantId, reason: budget.reason });
    return json(
      {
        error: budget.reason ?? "tenant_budget_exceeded",
        limit: budget.limit,
        used: budget.used,
      },
      { status: budget.reason?.startsWith("rate_limit") ? 429 : 402 },
    );
  }

  // ── Credit pre-check ──────────────────────────────────────────────────
  const { data: balanceRow } = await admin
    .from("ai_credits").select("balance").eq("user_id", userId).maybeSingle();
  const balance = Number(balanceRow?.balance ?? 0);
  if (balance < CREDIT_COST_PER_REQUEST) {
    logger.warn("credits_exhausted", { user_id: userId, balance });
    return json({ error: "credits_exhausted", balance, required: CREDIT_COST_PER_REQUEST }, { status: 402 });
  }

  // ── Log ai_runs row (pending) ─────────────────────────────────────────
  const aiRunId = crypto.randomUUID();
  const startedAt = Date.now();
  await admin.from("ai_runs").insert({
    id: aiRunId,
    user_id: userId,
    model: primaryModel,
    status: "pending",
    input: {
      operation, tool_slug: toolSlug, stream,
      trace_id: traceCtx.traceId, request_id: requestId,
      prompt_slug: body.prompt_slug ?? null,
      prompt_registry_id: promptRegistryId,
      prompt_version: promptVersion,
      tenant_id: tenantId,
      experiment: experiment
        ? {
            id: experiment.experimentId,
            name: experiment.name,
            variant: experiment.variant,
            version: experiment.version,
          }
        : null,
      routing: {
        chain: modelChain,
        policy_id: routing.policyId,
        source: routing.source,
      },
      rag: body.rag
        ? {
            collection_slug: body.rag.collection_slug,
            collection_id: ragCollectionId,
            top_k: body.rag.top_k ?? 5,
            chunks_retrieved: ragChunks.length,
            top_similarity: ragChunks[0]?.similarity ?? null,
          }
        : null,
      safety: {
        input_redacted: safetyCfg.redact_input && piiFindings.length > 0,
        output_redaction: safetyCfg.redact_output,
        pii_findings: piiFindings.map((f) => ({ type: f.type, count: f.count })),
      },
      metadata: body.metadata ?? {},
    },
  }).then(() => undefined, (e) => logger.warn("ai_run_insert_failed", { error: String(e) }));

  logger.info("ai_request_started", {
    ai_run_id: aiRunId, user_id: userId, tool_slug: toolSlug,
    model: primaryModel, model_chain: modelChain,
    routing_policy_id: routing.policyId, operation, stream,
  });

  const initialRunId = getLovableAiGatewayRunId(req);
  const gateway = createLovableAiGatewayProvider(apiKey, initialRunId);

  async function finalize(
    status: "completed" | "failed",
    fields: {
      tokens_in?: number; tokens_out?: number; cost_credits?: number;
      error?: string; output?: unknown; model_used?: string; attempts?: unknown[];
    },
  ) {
    const duration = Date.now() - startedAt;
    await admin.from("ai_runs").update({
      status,
      duration_ms: duration,
      model: fields.model_used ?? primaryModel,
      tokens_in: fields.tokens_in ?? null,
      tokens_out: fields.tokens_out ?? null,
      cost_credits: fields.cost_credits ?? null,
      error: fields.error ?? null,
      output: fields.output ?? null,
    }).eq("id", aiRunId);

    if (status === "completed") {
      const { error: debitErr } = await admin.rpc("debit_ai_credits", {
        _user_id: userId,
        _amount: fields.cost_credits ?? CREDIT_COST_PER_REQUEST,
        _reason: `ai.gateway:${toolSlug}`,
        _ref_id: aiRunId,
      });
      if (debitErr) logger.warn("credit_debit_failed", { error: debitErr.message });
    }

    logger[status === "completed" ? "info" : "error"](
      status === "completed" ? "ai_request_completed" : "ai_request_failed",
      { ai_run_id: aiRunId, duration_ms: duration, ...fields, output: undefined },
    );
  }

  // ── Stream path: no fallback (would corrupt in-flight token stream) ───
  if (operation === "chat" && stream) {
    try {
      const result = streamText({
        model: gateway(primaryModel),
        system: resolvedSystem,
        messages: convertToCoreMessages(body.messages!),
        onFinish: async ({ usage }) => {
          await finalize("completed", {
            tokens_in: usage?.promptTokens,
            tokens_out: usage?.completionTokens,
            cost_credits: CREDIT_COST_PER_REQUEST,
            model_used: primaryModel,
          });
        },
      });

      const response = result.toUIMessageStreamResponse({
        headers: getLovableAiGatewayResponseHeaders(undefined, {
          ...corsHeaders,
          "X-Request-Id": requestId,
          "X-AI-Run-Id": aiRunId,
          "X-AI-Model": primaryModel,
          ...(initialRunId ? { [LOVABLE_AIG_RUN_ID_HEADER]: initialRunId } : {}),
        }),
      });
      return withLovableAiGatewayRunIdHeader(response, gateway, corsHeaders);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await finalize("failed", { error: message, model_used: primaryModel });
      return json({ error: "ai_gateway_failed", details: message, ai_run_id: aiRunId }, { status: 502 });
    }
  }

  // ── Non-stream path: iterate the routing chain on retryable errors ────
  const attempts: Array<{ model: string; error: string; retryable: boolean }> = [];
  for (let i = 0; i < modelChain.length; i++) {
    const modelId = modelChain[i];
    try {
      const result = await generateText({
        model: gateway(modelId),
        system: resolvedSystem,
        ...(operation === "chat"
          ? { messages: convertToCoreMessages(body.messages!) }
          : { prompt: resolvedPrompt! }),
      });
      const outText = safetyCfg.redact_output ? redactPii(result.text).text : result.text;
      await finalize("completed", {
        tokens_in: result.usage?.promptTokens,
        tokens_out: result.usage?.completionTokens,
        cost_credits: CREDIT_COST_PER_REQUEST,
        output: { text: outText, finish_reason: result.finishReason, attempts },
        model_used: modelId,
      });
      if (cacheKey) {
        await writeCache(
          admin,
          cacheKey,
          cacheLookup,
          { text: outText, finish_reason: result.finishReason },
          result.usage?.promptTokens ?? null,
          result.usage?.completionTokens ?? null,
        );
      }
      return json(
        {
          ai_run_id: aiRunId,
          text: outText,
          usage: result.usage,
          finish_reason: result.finishReason,
          model: modelId,
          routing: { chain: modelChain, attempts, policy_id: routing.policyId },
        },
        {
          headers: {
            ...getLovableAiGatewayResponseHeaders(result.response.headers),
            "X-Request-Id": requestId,
            "X-AI-Run-Id": aiRunId,
            "X-AI-Model": modelId,
            "X-AI-Fallback-Depth": String(i),
          },
        },
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const retryable = isRetryableAiError(err);
      attempts.push({ model: modelId, error: message, retryable });
      logger.warn("ai_model_attempt_failed", { model: modelId, retryable, error: message });
      if (!retryable || i === modelChain.length - 1) {
        await finalize("failed", { error: message, model_used: modelId, attempts });
        return json(
          { error: "ai_gateway_failed", details: message, ai_run_id: aiRunId, attempts },
          { status: 502 },
        );
      }
      // else: fall through to the next model in the chain
    }
  }

  // Unreachable, but keeps TypeScript honest.
  await finalize("failed", { error: "no_models_in_chain", attempts });
  return json({ error: "no_models_in_chain", ai_run_id: aiRunId }, { status: 500 });
});
