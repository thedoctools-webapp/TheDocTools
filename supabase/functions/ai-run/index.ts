// Streams AI completions via Lovable AI Gateway, debits credits, logs run.
// Phase 3: Zod-validated body + RFC 7807 problem responses.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit } from "../_shared/rate-limit.ts";
import { problemResponse } from "../_shared/problem.ts";
import { hasOnlyUserAssistantRoles } from "../_shared/ai-message-validation.ts";
import { endsWithUserMessage } from "../_shared/security-boundaries.ts";
import { recordAiRunBeforeCall } from "../_shared/ai-run-record.ts";
import { refundAiCredits, spendAiCredits } from "../_shared/ai-credits.ts";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-3-flash-preview";

const BodySchema = z.object({
  model: z.string().min(1).max(200).optional(),
  messages: z
    .array(
      z.object({
        // The caller writes only their own side of the exchange.
        role: z.enum(["user"]),
        content: z.string().min(1).max(64_000),
      }),
    )
    .min(1)
    .max(200),
  tool_id: z.string().uuid().optional(),
  prompt_id: z.string().uuid().optional(),
  stream: z.boolean().optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return problemResponse({ code: "unauthorized", detail: "Missing Authorization header" }, corsHeaders);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: userData } = await supabase.auth.getUser(auth.replace("Bearer ", ""));
    const user = userData.user;
    if (!user) return problemResponse({ code: "unauthorized", detail: "Invalid token" }, corsHeaders);

    if (!(await rateLimit(`ai-run:${user.id}`, 30, 60))) {
      return problemResponse({ code: "rate_limited", detail: "Too many requests" }, corsHeaders);
    }

    const DAILY_CAP = Number(Deno.env.get("AI_DAILY_CAP_PER_USER") ?? "200");
    const { data: last24 } = await supabase.rpc("ai_runs_last_24h", { _user_id: user.id });
    if (typeof last24 === "number" && last24 >= DAILY_CAP) {
      return problemResponse(
        {
          code: "rate_limited",
          title: "daily cap reached",
          detail: `Daily AI usage cap of ${DAILY_CAP} runs reached.`,
          extensions: { cap: DAILY_CAP, used: last24 },
        },
        corsHeaders,
      );
    }

    const raw = await req.json().catch(() => null);
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return problemResponse(
        {
          code: "bad_request",
          detail: "Invalid request body",
          extensions: { errors: parsed.error.flatten().fieldErrors },
        },
        corsHeaders,
      );
    }
    const body = parsed.data;
    if (!hasOnlyUserAssistantRoles(body.messages) || !endsWithUserMessage(body.messages)) {
      return problemResponse({ code: "bad_request", detail: "Only user and assistant messages are allowed." }, corsHeaders);
    }
    const model = body.model ?? DEFAULT_MODEL;

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      return problemResponse(
        { code: "internal", detail: "AI gateway not configured" },
        corsHeaders,
      );
    }

    // The daily cap counts recorded runs, so a run that cannot be recorded is not sent.
    const runId = await recordAiRunBeforeCall(supabase, {
      user_id: user.id,
      tool_id: body.tool_id ?? null,
      prompt_id: body.prompt_id ?? null,
      model,
      input: body.messages,
      cost_credits: 1,
    });
    if (!runId) {
      return problemResponse({ code: "internal", detail: "The run could not be recorded" }, corsHeaders);
    }

    // Credits are taken before the paid call. A first-time user gets the
    // one-off starter balance; a charge that cannot be confirmed is refused.
    const charge = { userId: user.id, amount: 1, reason: "ai_run", refId: runId };
    const spent = await spendAiCredits(supabase, { ...charge, starter: true });
    if (spent !== "ok") {
      await supabase.from("ai_runs").update({ status: "failed" }).eq("id", runId).then(() => undefined, () => undefined);
      return new Response(
        JSON.stringify(spent === "insufficient"
          ? { error: "credits_exhausted", detail: "AI credit balance exhausted" }
          : { error: "credits_unavailable", detail: "AI credits could not be checked" }),
        { status: spent === "insufficient" ? 402 : 503, headers: { ...corsHeaders, "content-type": "application/json" } },
      );
    }
    const refund = () => refundAiCredits(supabase, { ...charge, reason: "ai_run_refund" });

    const upstream = await fetch(GATEWAY, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ model, messages: body.messages, stream: body.stream ?? true }),
    });

    if (!upstream.ok) await refund();
    if (upstream.status === 429) {
      return problemResponse({ code: "rate_limited", detail: "Upstream rate limited" }, corsHeaders);
    }
    if (upstream.status === 402) {
      return problemResponse(
        { code: "forbidden", title: "payment required", detail: "Upstream payment required" },
        corsHeaders,
      );
    }
    if (!upstream.ok) {
      const t = await upstream.text();
      return problemResponse(
        { code: "internal", title: "gateway error", detail: t.slice(0, 500) },
        corsHeaders,
      );
    }

    return new Response(upstream.body, {
      headers: {
        ...corsHeaders,
        "content-type": upstream.headers.get("content-type") ?? "text/event-stream",
      },
    });
  } catch (e) {
    console.error("ai-run error", e);
    return problemResponse(
      { code: "internal", detail: (e as Error).message ?? "Internal error" },
      corsHeaders,
    );
  }
});
