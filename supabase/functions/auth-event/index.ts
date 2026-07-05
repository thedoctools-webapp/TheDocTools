// Records login/auth events into audit_logs for security review.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    if (!(await rateLimit(`auth-event:${ipFromRequest(req)}`, 60, 60))) {
      return json({ error: "rate_limited" }, 429);
    }
    const auth = req.headers.get("Authorization");
    if (!auth) return json({ error: "unauthorized" }, 401);


    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: userData } = await supabase.auth.getUser(auth.replace("Bearer ", ""));
    const user = userData.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    const { event, meta } = await req.json();
    if (!event) return json({ error: "event required" }, 400);

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: `auth.${event}`,
      entity_type: "auth",
      entity_id: user.id,
      diff: meta ?? {},
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      user_agent: req.headers.get("user-agent") ?? null,
    });
    return json({ ok: true });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
