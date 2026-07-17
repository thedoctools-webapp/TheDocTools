// Wave A | Enterprise AI Platform gateway (transparent front-door).
//
// Every AI request in TheDocTools SHOULD flow through this function.
// For Wave A the gateway is deliberately minimal: it authenticates,
// deducts one AI credit, dispatches to Lovable AI Gateway, and logs
// the full request lifecycle to `ai_requests` with an OTel-shaped
// trace. Routing, moderation, and caching are wired in later waves.

import { generateText, streamText, convertToModelMessages, type UIMessage } from "npm:ai@4.3.19";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayResponseHeaders,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
  LOVABLE_AIG_RUN_ID_HEADER,
} from "../_shared/ai-gateway.ts";
import { createOtelLogger, parseTraceparent } from "../_shared/logger.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-request-id, traceparent",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers":
    "X-Request-Id, X-AI-Request-Id, X-Lovable-AIG-Run-ID",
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
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, { status: 405 });
  }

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

  // ── AuthN ────────────────────────────────────────────────────────────────
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const token = authHeader.slice(7);
  const { data: authData, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !authData.user) {
    return json({ error: "unauthorized" }, { status: 401 });
  }
  const userId = authData.user.id;

  // ── Parse body ──────────────────────────────────────────────────────────
  let body: GatewayRequestBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_json" }, { status: 400 });
  }
  const operation = body.operation ?? (body.messages ? "chat" : "generate");
  if (operation === "chat" && (!Array.isArray(body.messages) || body.messages.length === 0)) {
    return json({ error: "messages_required" }, { status: 400 });
  }
  if (operation === "generate" && !body.prompt) {
    return json({ error: "prompt_required" }, { status: 400 });
  }

  const modelId = body.model ?? DEFAULT_MODEL;
  const stream = body.stream ?? operation === "chat";
  const toolSlug = body.tool_slug ?? "ai.gateway.generic";

  // ── Credit reservation (Wave A: simple pre-check + immediate debit) ─────
  const { data: balanceRow } = await admin
    .from("ai_credits")
    .select("balance")
    .eq("user_id", userId)
    .maybeSingle();
  const balance = balanceRow?.balance ?? 0;
  if (balance < CREDIT_COST_PER_REQUEST) {
    logger.warn("credits_exhausted", { user_id: userId, balance });
    return json(
      { error: "credits_exhausted", balance, required: CREDIT_COST_PER_REQUEST },
      { status: 402 },
    );
  }

  // ── Log request row (pending) ───────────────────────────────────────────
  const aiRequestId = crypto.randomUUID();
  const startedAt = Date.now();
  await admin.from("ai_requests").insert({
    id: aiRequestId,
    user_id: userId,
    tool_slug: toolSlug,
    model: modelId,
    provider: modelId.split("/")[0] ?? "unknown",
    operation,
    status: "pending",
    trace_id: traceCtx.traceId,
    request_id: requestId,
    stream,
    metadata: body.metadata ?? {},
  }).then(() => undefined, (e) => logger.warn("ai_request_insert_failed", { error: String(e) }));

  logger.info("ai_request_started", {
    ai_request_id: aiRequestId,
    user_id: userId,
    tool_slug: toolSlug,
    model: modelId,
    operation,
    stream,
  });

  // ── Dispatch via Lovable AI Gateway ─────────────────────────────────────
  const initialRunId = getLovableAiGatewayRunId(req);
  const gateway = createLovableAiGatewayProvider(apiKey, initialRunId);
  const model = gateway(modelId);

  async function finalize(
    status: "completed" | "failed",
    fields: {
      tokens_in?: number;
      tokens_out?: number;
      cost_credits?: number;
      error?: string;
    },
  ) {
    const latency = Date.now() - startedAt;
    await Promise.all([
      admin.from("ai_requests").update({
        status,
        latency_ms: latency,
        tokens_in: fields.tokens_in ?? null,
        tokens_out: fields.tokens_out ?? null,
        cost_credits: fields.cost_credits ?? null,
        error_message: fields.error ?? null,
        completed_at: new Date().toISOString(),
      }).eq("id", aiRequestId),
      status === "completed"
        ? admin.rpc("debit_ai_credits", {
            _user_id: userId,
            _amount: fields.cost_credits ?? CREDIT_COST_PER_REQUEST,
            _reason: `ai.gateway:${toolSlug}`,
            _ref: aiRequestId,
          })
        : Promise.resolve(),
    ]);
    logger[status === "completed" ? "info" : "error"](
      status === "completed" ? "ai_request_completed" : "ai_request_failed",
      { ai_request_id: aiRequestId, latency_ms: latency, ...fields },
    );
  }

  try {
    if (operation === "chat" && stream) {
      const result = streamText({
        model,
        system: body.system,
        messages: await convertToModelMessages(body.messages!),
        onFinish: async ({ usage }) => {
          await finalize("completed", {
            tokens_in: usage?.promptTokens,
            tokens_out: usage?.completionTokens,
            cost_credits: CREDIT_COST_PER_REQUEST,
          });
        },
      });

      const response = result.toUIMessageStreamResponse({
        headers: getLovableAiGatewayResponseHeaders(undefined, {
          ...corsHeaders,
          "X-Request-Id": requestId,
          "X-AI-Request-Id": aiRequestId,
          ...(initialRunId ? { [LOVABLE_AIG_RUN_ID_HEADER]: initialRunId } : {}),
        }),
      });
      return withLovableAiGatewayRunIdHeader(response, gateway, corsHeaders);
    }

    // Non-streaming: chat or one-shot generate
    const result = await generateText({
      model,
      system: body.system,
      ...(operation === "chat"
        ? { messages: await convertToModelMessages(body.messages!) }
        : { prompt: body.prompt! }),
    });
    await finalize("completed", {
      tokens_in: result.usage?.promptTokens,
      tokens_out: result.usage?.completionTokens,
      cost_credits: CREDIT_COST_PER_REQUEST,
    });
    return json(
      {
        ai_request_id: aiRequestId,
        text: result.text,
        usage: result.usage,
        finish_reason: result.finishReason,
      },
      {
        headers: {
          ...getLovableAiGatewayResponseHeaders(result.response.headers),
          "X-Request-Id": requestId,
          "X-AI-Request-Id": aiRequestId,
        },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await finalize("failed", { error: message });
    return json(
      { error: "ai_gateway_failed", details: message, ai_request_id: aiRequestId },
      { status: 502 },
    );
  }
});
