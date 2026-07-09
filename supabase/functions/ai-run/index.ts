// Streams AI completions via Lovable AI Gateway, debits credits, logs run.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";


const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-3-flash-preview";

interface Body {
  model?: string;
  messages: Array<{ role: string; content: string }>;
  tool_id?: string;
  prompt_id?: string;
  stream?: boolean;
}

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

    if (!(await rateLimit(`ai-run:${user.id}`, 30, 60))) {
      return json({ error: "rate_limited" }, 429);
    }

    // P8 | Daily AI usage cap. Anonymous/free users are capped server-side so
    // a compromised token, misbehaving client, or novel jailbreak cannot drain
    // provider spend. Cap is generous for real users; hard ceiling for abuse.
    const DAILY_CAP = Number(Deno.env.get("AI_DAILY_CAP_PER_USER") ?? "200");
    const { data: last24 } = await supabase.rpc("ai_runs_last_24h", { _user_id: user.id });
    if (typeof last24 === "number" && last24 >= DAILY_CAP) {
      return json({ error: "daily_cap_reached", cap: DAILY_CAP, used: last24 }, 429);
    }




    const body: Body = await req.json();
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return json({ error: "messages required" }, 400);
    }
    const model = body.model ?? DEFAULT_MODEL;

    // Credit check (free defaults: 100 credits)
    const { data: credits } = await supabase
      .from("ai_credits")
      .select("balance")
      .eq("user_id", user.id)
      .maybeSingle();
    const balance = credits?.balance ?? 0;
    if (balance <= 0) {
      // seed on first use
      if (!credits) {
        await supabase.from("ai_credits").insert({ user_id: user.id, balance: 100, lifetime: 100 });
      } else {
        return json({ error: "no_credits" }, 402);
      }
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) return json({ error: "gateway_not_configured" }, 500);

    const upstream = await fetch(GATEWAY, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ model, messages: body.messages, stream: body.stream ?? true }),
    });

    if (upstream.status === 429) return json({ error: "rate_limited" }, 429);
    if (upstream.status === 402) return json({ error: "payment_required" }, 402);
    if (!upstream.ok) {
      const t = await upstream.text();
      return json({ error: "gateway_error", detail: t }, 502);
    }

    // Debit 1 credit per run (crude; refined later per-token)
    await supabase.rpc("increment_ai_credits", { _user_id: user.id, _delta: -1 }).catch(() => {});
    await supabase.from("ai_credit_ledger").insert({
      user_id: user.id,
      delta: -1,
      reason: "ai_run",
    }).catch(() => {});

    await supabase.from("ai_runs").insert({
      user_id: user.id,
      tool_id: body.tool_id ?? null,
      prompt_id: body.prompt_id ?? null,
      model,
      input: body.messages,
      status: "streaming",
      cost_credits: 1,
    }).catch(() => {});

    return new Response(upstream.body, {
      headers: {
        ...corsHeaders,
        "content-type": upstream.headers.get("content-type") ?? "text/event-stream",
      },
    });
  } catch (e) {
    console.error("ai-run error", e);
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
