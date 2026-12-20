// Wave H | Enterprise AI Agent Runtime.
//
// Executes an ai_agents definition against a user input using AI SDK
// tool-calling. Records the run + every step to ai_agent_runs / ai_agent_steps.
// Enforces the configured max-step count, moderation via ai-gateway
// budgets/credits are enforced upstream by whichever tools the model invokes.

import { generateText, type StepResult } from "npm:ai@4.3.19";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayResponseHeaders,
} from "../_shared/ai-gateway.ts";
import { createOtelLogger, parseTraceparent } from "../_shared/logger.ts";
import { buildAgentTools } from "../_shared/ai/agent-tools.ts";
import { buildMcpAgentTools, type McpServerRow } from "../_shared/ai/mcp.ts";
import { moderatePrompt } from "../_shared/ai/moderation.ts";
import { redactPii } from "../_shared/ai/redact.ts";
import { isUuid } from "../_shared/security-boundaries.ts";
import { wrapToolWithApproval, isApprovalPending } from "../_shared/ai/approval.ts";
import { activeRoles } from "../_shared/active-roles.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-request-id, traceparent",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "X-Request-Id, X-Agent-Run-Id",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const CREDIT_COST_PER_RUN = 2; // Agent runs are more expensive than single-shot.

interface AgentRunRequest {
  agent_slug: string;
  input: string;
  tenant_id?: string | null;
  metadata?: Record<string, unknown>;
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
    serviceName: "ai-agent-run",
    traceId: traceCtx.traceId,
    spanId: traceCtx.spanId,
    attributes: { request_id: requestId },
  });

  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) return json({ error: "missing_lovable_api_key" }, { status: 500 });

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  let userId: string;
  const internalKey = req.headers.get("x-internal-invoker");
  if (internalKey && internalKey === SERVICE_ROLE) {
    // Trusted server-to-server call (scheduler). user_id must be in body.
    const preview = await req.clone().json().catch(() => ({} as Record<string, unknown>));
    const uid = (preview as { user_id?: string }).user_id;
    if (!uid) return json({ error: "user_id_required_for_internal" }, { status: 400 });
    userId = uid;
  } else {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, { status: 401 });
    const { data: authData, error: authErr } = await admin.auth.getUser(authHeader.slice(7));
    if (authErr || !authData.user) return json({ error: "unauthorized" }, { status: 401 });
    userId = authData.user.id;
  }

  let body: AgentRunRequest;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, { status: 400 }); }

  if (!body.agent_slug || typeof body.agent_slug !== "string") {
    return json({ error: "agent_slug_required" }, { status: 400 });
  }
  if (!body.input || typeof body.input !== "string") {
    return json({ error: "input_required" }, { status: 400 });
  }
  // The tenant identifier is placed in a database filter, so it must be a plain UUID.
  if (body.tenant_id != null && !isUuid(body.tenant_id)) {
    return json({ error: "tenant_id_invalid" }, { status: 400 });
  }

  // ── Load agent definition ─────────────────────────────────────────────
  const { data: agent, error: agentErr } = await admin
    .from("ai_agents")
    .select("id, slug, name, system_prompt, model, temperature, max_steps, allowed_tools, approval_required_tools, tenant_id, created_by, is_active")
    .eq("slug", body.agent_slug)
    .maybeSingle();
  if (agentErr || !agent) return json({ error: "agent_not_found" }, { status: 404 });
  if (!agent.is_active) return json({ error: "agent_inactive" }, { status: 403 });
  if (agent.tenant_id && body.tenant_id && agent.tenant_id !== body.tenant_id) {
    return json({ error: "agent_tenant_mismatch" }, { status: 403 });
  }
  const roleRows = await activeRoles(admin, userId);
  const isPlatformAdmin = internalKey === SERVICE_ROLE || (roleRows ?? []).some((row) =>
    row.role === "admin" || row.role === "super_admin"
  );
  if (agent.tenant_id && !isPlatformAdmin && agent.created_by !== userId) {
    return json({ error: "agent_tenant_forbidden" }, { status: 403 });
  }
  if (!agent.tenant_id && body.tenant_id && !isPlatformAdmin) {
    return json({ error: "tenant_scope_forbidden" }, { status: 403 });
  }
  const runTenantId = isPlatformAdmin
    ? body.tenant_id ?? agent.tenant_id ?? null
    : agent.tenant_id ?? null;

  // ── Moderation ────────────────────────────────────────────────────────
  const mod = moderatePrompt({ prompt: body.input });
  if (!mod.allowed) {
    return json({ error: "moderation_blocked", reason: mod.reason }, { status: 451 });
  }

  // ── Credit pre-check ──────────────────────────────────────────────────
  const { data: balanceRow } = await admin
    .from("ai_credits").select("balance").eq("user_id", userId).maybeSingle();
  const balance = Number(balanceRow?.balance ?? 0);
  if (balance < CREDIT_COST_PER_RUN) {
    return json({ error: "credits_exhausted", balance, required: CREDIT_COST_PER_RUN }, { status: 402 });
  }

  // ── Insert run row ────────────────────────────────────────────────────
  const runId = crypto.randomUUID();
  const startedAt = Date.now();
  await admin.from("ai_agent_runs").insert({
    id: runId,
    agent_id: agent.id,
    user_id: userId,
    tenant_id: runTenantId,
    status: "running",
    input: { input: body.input, metadata: body.metadata ?? {} },
    trace_id: traceCtx.traceId,
  });

  logger.info("agent_run_started", {
    run_id: runId, agent_slug: agent.slug, model: agent.model,
    allowed_tools: agent.allowed_tools, max_steps: agent.max_steps,
  });

  const gateway = createLovableAiGatewayProvider(apiKey);
  const builtInTools = buildAgentTools(agent.allowed_tools ?? [], {
    admin, apiKey, userId, tenantId: runTenantId, agentId: agent.id, isPlatformAdmin,
  });

  // ── Wave O | Load durable agent memory for (agent, user) ─────────────
  let memoryPreamble = "";
  try {
    const { data: mem } = await admin
      .from("ai_agent_memory")
      .select("memory_key, memory_value, importance")
      .eq("agent_id", agent.id)
      .eq("user_id", userId)
      .order("importance", { ascending: false })
      .order("last_accessed_at", { ascending: false })
      .limit(20);
    if (mem && mem.length > 0) {
      memoryPreamble = "\n\nKnown facts about this user (from prior conversations):\n" +
        mem.map((m) => `- ${m.memory_key}: ${m.memory_value}`).join("\n");
      // Touch access timestamps (fire-and-forget).
      admin.from("ai_agent_memory")
        .update({ last_accessed_at: new Date().toISOString() })
        .eq("agent_id", agent.id)
        .eq("user_id", userId)
        .then(() => undefined, () => undefined);
    }
  } catch (err) {
    logger.warn("agent_memory_load_failed", { error: String(err) });
  }

  // ── Wave K | Federate external MCP servers (tenant-scoped + globals) ──
  let mcpServers: McpServerRow[] = [];
  {
    const { data } = await admin
      .from("ai_mcp_servers")
      .select("id, slug, name, url, auth_header_name, auth_token, allowed_tools, is_active, tenant_id")
      .eq("is_active", true)
      .or(runTenantId ? `tenant_id.is.null,tenant_id.eq.${runTenantId}` : "tenant_id.is.null");
    mcpServers = (data ?? []) as McpServerRow[];
  }
  const mcp = mcpServers.length > 0
    ? await buildMcpAgentTools(mcpServers)
    : { tools: {}, errors: [], connected: [] };
  if (mcp.errors.length > 0) {
    logger.warn("mcp_discovery_errors", { errors: mcp.errors });
  }
  if (mcp.connected.length > 0) {
    logger.info("mcp_connected", { connected: mcp.connected });
  }
  const combinedTools: Record<string, ReturnType<typeof import("npm:ai@4.3.19").tool>> = {
    ...builtInTools,
    ...mcp.tools,
  };

  // Wave L | Wrap approval-gated tools before handing them to the model.
  const approvalList = new Set<string>(agent.approval_required_tools ?? []);
  const tools: Record<string, ReturnType<typeof import("npm:ai@4.3.19").tool>> = {};
  for (const [name, t] of Object.entries(combinedTools)) {
    tools[name] = approvalList.has(name)
      ? wrapToolWithApproval(name, t, {
          admin, runId, agentId: agent.id, userId, tenantId: runTenantId,
        })
      : t;
  }

  let stepCounter = 0;
  async function persistStep(step: StepResult<Record<string, ReturnType<typeof import("npm:ai@4.3.19").tool>>>) {
    // Persist text output as a `text` step.
    const rows: Array<Record<string, unknown>> = [];
    if (step.text && step.text.trim().length > 0) {
      rows.push({
        run_id: runId,
        step_number: ++stepCounter,
        step_type: "text",
        output: { text: step.text, finish_reason: step.finishReason },
        tokens_in: step.usage?.promptTokens ?? null,
        tokens_out: step.usage?.completionTokens ?? null,
      });
    }
    for (const call of step.toolCalls ?? []) {
      rows.push({
        run_id: runId,
        step_number: ++stepCounter,
        step_type: "tool_call",
        tool_name: call.toolName,
        input: call.args ?? null,
      });
    }
    for (const result of step.toolResults ?? []) {
      rows.push({
        run_id: runId,
        step_number: ++stepCounter,
        step_type: "tool_result",
        tool_name: result.toolName,
        output: (result as { result?: unknown }).result ?? null,
      });
    }
    if (rows.length > 0) {
      await admin.from("ai_agent_steps").insert(rows).then(() => undefined, () => undefined);
    }
  }

  try {
    const result = await generateText({
      model: gateway(agent.model),
      system: (agent.system_prompt ?? "") + memoryPreamble,
      prompt: body.input,
      tools,
      temperature: Number(agent.temperature ?? 0.2),
      maxSteps: Math.max(1, Math.min(50, agent.max_steps ?? 10)),
      onStepFinish: persistStep,
    });

    const durationMs = Date.now() - startedAt;
    const tokensIn = result.usage?.promptTokens ?? null;
    const tokensOut = result.usage?.completionTokens ?? null;

    // Wave L | Output-side PII redaction before persistence.
    const outSafety = redactPii(result.text ?? "");
    const safeText = outSafety.text;
    if (outSafety.findings.length > 0) {
      logger.warn("output_pii_redacted", { run_id: runId, findings: outSafety.findings });
    }

    await admin.from("ai_agent_runs").update({
      status: "completed",
      output: { text: safeText, finish_reason: result.finishReason, pii_findings: outSafety.findings },
      final_text: safeText,
      steps_used: result.steps?.length ?? stepCounter,
      tokens_in: tokensIn,
      tokens_out: tokensOut,
      cost_credits: CREDIT_COST_PER_RUN,
      duration_ms: durationMs,
    }).eq("id", runId);

    await admin.rpc("debit_ai_credits", {
      _user_id: userId,
      _amount: CREDIT_COST_PER_RUN,
      _reason: `ai.agent:${agent.slug}`,
      _ref_id: runId,
    }).then(() => undefined, (e) => logger.warn("credit_debit_failed", { error: String(e) }));

    logger.info("agent_run_completed", { run_id: runId, duration_ms: durationMs, steps: result.steps?.length });

    return json(
      {
        run_id: runId,
        agent_slug: agent.slug,
        final_text: safeText,
        finish_reason: result.finishReason,
        steps_used: result.steps?.length ?? stepCounter,
        usage: result.usage,
        pii_findings: outSafety.findings,
      },
      {
        headers: {
          ...getLovableAiGatewayResponseHeaders(result.response?.headers),
          "X-Request-Id": requestId,
          "X-Agent-Run-Id": runId,
        },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const durationMs = Date.now() - startedAt;

    // Wave L | Approval pending is a graceful pause, not a failure.
    if (isApprovalPending(err)) {
      await admin.from("ai_agent_runs").update({
        status: "awaiting_approval",
        error: null,
        duration_ms: durationMs,
        steps_used: stepCounter,
      }).eq("id", runId);
      logger.info("agent_run_paused_for_approval", { run_id: runId });
      return json(
        { run_id: runId, agent_slug: agent.slug, status: "awaiting_approval" },
        { status: 202, headers: { "X-Request-Id": requestId, "X-Agent-Run-Id": runId } },
      );
    }

    await admin.from("ai_agent_runs").update({
      status: "failed",
      error: message,
      duration_ms: durationMs,
      steps_used: stepCounter,
    }).eq("id", runId);
    await admin.from("ai_agent_steps").insert({
      run_id: runId,
      step_number: ++stepCounter,
      step_type: "error",
      output: { error: message },
    }).then(() => undefined, () => undefined);
    logger.error("agent_run_failed", { run_id: runId, error: message });
    return json({ error: "agent_run_failed", run_id: runId, details: message }, { status: 502 });
  }
});
