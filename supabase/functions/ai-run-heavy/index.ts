// Dedicated slot for long-running / high-token AI runs (deep-research,
// document extraction). Split from `ai-run` so a slow request pool cannot
// starve interactive tool completions. Has its own rate limit + higher cost.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit } from "../_shared/rate-limit.ts";
import { z } from "npm:zod@3.23.8";
import { hasOnlyUserAssistantRoles } from "../_shared/ai-message-validation.ts";
import { endsWithUserMessage } from "../_shared/security-boundaries.ts";
import { recordAiRunBeforeCall } from "../_shared/ai-run-record.ts";
import { refundAiCredits, spendAiCredits } from "../_shared/ai-credits.ts";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-3-pro-preview";
const COST_CREDITS = 5;

interface Body {
  model?: string;
  messages: Array<{ role: string; content: string }>;
  tool_id?: string;
  prompt_id?: string;
}

const BodySchema = z.object({
  model: z.string().min(1).max(200).optional(),
  messages: z.array(z.object({
    // The caller writes only their own side of the exchange.
    role: z.enum(["user"]),
    content: z.string().min(1).max(64_000),
  })).min(1).max(200),
  tool_id: z.string().uuid().optional(),
  prompt_id: z.string().uuid().optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return json({ error: "unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: userData } = await supabase.auth.getUser(auth.replace("Bearer ", ""));
    const user = userData.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    // Tighter per-user limit for expensive runs.
    if (!(await rateLimit(`ai-heavy:${user.id}`, 5, 60))) {
      return json({ error: "rate_limited" }, 429);
    }

    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "invalid_messages_or_request" }, 400);
    const body: Body = parsed.data;
    if (!hasOnlyUserAssistantRoles(body.messages) || !endsWithUserMessage(body.messages)) {
      return json({ error: "only_user_and_assistant_messages_allowed" }, 400);
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) return json({ error: "gateway_not_configured" }, 500);

    const model = body.model ?? DEFAULT_MODEL;
    // A run that cannot be recorded is not sent to the model.
    const runId = await recordAiRunBeforeCall(supabase, {
      user_id: user.id,
      tool_id: body.tool_id ?? null,
      prompt_id: body.prompt_id ?? null,
      model,
      input: body.messages,
      cost_credits: COST_CREDITS,
    });
    if (!runId) return json({ error: "run_not_recorded" }, 500);
    // Credits are taken before the paid call; a charge that cannot be confirmed is refused.
    const charge = { userId: user.id, amount: COST_CREDITS, reason: "ai_run_heavy", refId: runId };
    const spent = await spendAiCredits(supabase, charge);
    if (spent !== "ok") {
      await supabase.from("ai_runs").update({ status: "failed" }).eq("id", runId).then(() => undefined, () => undefined);
      return spent === "insufficient" ? json({ error: "no_credits" }, 402) : json({ error: "credits_unavailable" }, 503);
    }
    const upstream = await fetch(GATEWAY, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ model, messages: body.messages, stream: true }),
    });

    if (!upstream.ok) await refundAiCredits(supabase, { ...charge, reason: "ai_run_heavy_refund" });
    if (upstream.status === 429) return json({ error: "rate_limited" }, 429);
    if (upstream.status === 402) return json({ error: "payment_required" }, 402);
    if (!upstream.ok) {
      return json({ error: "gateway_error", detail: await upstream.text() }, 502);
    }

    return new Response(upstream.body, {
      headers: {
        ...corsHeaders,
        "content-type": upstream.headers.get("content-type") ?? "text/event-stream",
      },
    });
  } catch (e) {
    console.error("ai-run-heavy error", e);
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
