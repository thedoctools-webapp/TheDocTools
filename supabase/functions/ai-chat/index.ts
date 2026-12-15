// Wave 5: Streaming AI assistant chat endpoint.
// Uses Lovable AI Gateway via the AI SDK. Debits 1 AI credit per completed turn
// on the authenticated user's ledger.
import { convertToCoreMessages, streamText, type UIMessage } from "npm:ai@4.3.19";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayResponseHeaders,
  getLovableAiGatewayRunId,
  LOVABLE_AIG_RUN_ID_HEADER,
} from "../_shared/ai-gateway.ts";
import { enforceRateLimit } from "../_shared/rate-limit.ts";
import { hasOnlyUserAssistantRoles } from "../_shared/ai-message-validation.ts";
import { endsWithUserMessage } from "../_shared/security-boundaries.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const SYSTEM_PROMPT = `You are the DocTools AI assistant. Help users pick the right document tool,
explain how to use a tool, or answer document-workflow questions. Keep responses concise and factual.
Never claim to process user files server-side | all document processing runs client-side for privacy.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "missing_lovable_api_key" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data: authData, error: authError } = await admin.auth.getUser(authHeader.slice(7));
  const userId = authData.user?.id;
  if (authError || !userId) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const rateLimited = await enforceRateLimit(req, "ai-chat", 20, 60, corsHeaders);
  if (rateLimited) return rateLimited;
  const { data: credits, error: creditsError } = await admin
    .from("ai_credits")
    .select("balance")
    .eq("user_id", userId)
    .maybeSingle();
  if (creditsError) {
    return new Response(JSON.stringify({ error: "credits_unavailable" }), {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  if (Number(credits?.balance ?? 0) < 1) {
    return new Response(JSON.stringify({ error: "credits_exhausted", required: 1 }), {
      status: 402,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let body: { messages: UIMessage[]; model?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return new Response(JSON.stringify({ error: "messages_required" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // The instructions come from this file only: a caller may send its own and
  // the assistant's earlier turns, never a system or tool turn.
  if (!hasOnlyUserAssistantRoles(body.messages) || !endsWithUserMessage(body.messages)) {
    return new Response(JSON.stringify({ error: "only_user_and_assistant_messages_allowed" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const initialRunId = getLovableAiGatewayRunId(req);
  const gateway = createLovableAiGatewayProvider(apiKey, initialRunId);
  const modelId = body.model ?? "google/gemini-2.5-flash";
  const model = gateway(modelId);

  // Wave M/N | Lazy import PII redactor + streaming transform.
  const { redactPii } = await import("../_shared/ai/redact.ts");
  const { piiRedactionTransform } = await import("../_shared/ai/stream-transform.ts");

  const result = streamText({
    model,
    system: SYSTEM_PROMPT,
    messages: convertToCoreMessages(body.messages),
    // Wave N | Redact PII from live tokens before they reach the client.
    experimental_transform: piiRedactionTransform({
      windowChars: 160,
      onFindings: (findings) => {
        if (findings.length === 0) return;
        const rows = findings.map((f) => ({
          user_id: userId,
          tool_slug: "ai-chat",
          reason: "pii_redacted_in_stream",
          matched_rule: f.type,
          sample: f.sample ?? null,
          severity: "audit",
        }));
        admin.from("ai_moderation_events").insert(rows)
          .then(() => undefined, () => undefined);
      },
    }),
    onFinish: async (event: { text?: string }) => {
      // Wave M | Audit completed output for any PII that slipped past the window.
      try {
        const out = redactPii(event.text ?? "");
        if (out.findings.length > 0) {
          const rows = out.findings.map((f) => ({
            user_id: userId,
            tool_slug: "ai-chat",
            reason: "pii_detected_in_output",
            matched_rule: f.type,
            sample: f.sample ?? null,
            severity: "audit",
          }));
          await admin.from("ai_moderation_events").insert(rows)
            .then(() => undefined, () => undefined);
        }
      } catch (err) {
        console.error("chat_pii_audit_failed", err);
      }
      try {
        await admin.rpc("debit_ai_credits", {
          _user_id: userId,
          _amount: 1,
          _reason: `ai_chat:${modelId}`,
          _ref_id: null,
        });
      } catch (err) {
        console.error("debit_ai_credits_failed", err);
      }
    },
  });

  const response = result.toUIMessageStreamResponse({
    headers: getLovableAiGatewayResponseHeaders(undefined, {
      ...corsHeaders,
      ...(initialRunId ? { [LOVABLE_AIG_RUN_ID_HEADER]: initialRunId } : {}),
    }),
  });
  return response;
});
