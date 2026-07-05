// Lightweight analytics beacon. Batches events + page_views into Postgres.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";


interface EventIn {
  type: "event" | "page_view";
  name?: string;
  path?: string;
  session_id?: string;
  referrer?: string;
  props?: Record<string, unknown>;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!(await rateLimit(`track:${ipFromRequest(req)}`, 600, 60))) {
      return json({ ok: false, error: "rate_limited" }, 429);
    }
    const body = await req.json().catch(() => ({}));
    const events: EventIn[] = Array.isArray(body?.events) ? body.events : [];
    if (events.length === 0 || events.length > 100) {
      return json({ ok: false, error: "invalid batch" }, 400);
    }


    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const ua = req.headers.get("user-agent") ?? null;

    const authHeader = req.headers.get("Authorization");
    let user_id: string | null = null;
    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data } = await supabase.auth.getUser(token);
      user_id = data.user?.id ?? null;
    }

    const eventRows = events
      .filter((e) => e.type === "event" && e.name)
      .map((e) => ({
        name: e.name!,
        user_id,
        session_id: e.session_id ?? null,
        props: e.props ?? {},
        ip,
        user_agent: ua,
      }));

    const pageRows = events
      .filter((e) => e.type === "page_view" && e.path)
      .map((e) => ({
        path: e.path!,
        user_id,
        session_id: e.session_id ?? null,
        referrer: e.referrer ?? null,
        ip,
        user_agent: ua,
      }));

    if (eventRows.length) await supabase.from("events").insert(eventRows);
    if (pageRows.length) await supabase.from("page_views").insert(pageRows);

    return json({ ok: true, ingested: eventRows.length + pageRows.length });
  } catch (e) {
    console.error("track error", e);
    return json({ ok: false, error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
