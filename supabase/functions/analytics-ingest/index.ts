// Dedicated high-throughput analytics ingestion. Batched, dedicated rate
// limit separate from `track` so a burst here can't starve other functions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";

interface Event {
  name: string;
  props?: Record<string, unknown>;
  ts?: string;
  session_id?: string;
  path?: string;
}

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const ip = ipFromRequest(req);
  // Higher limit than /track; batched writes so this is still cheap.
  if (!(await rateLimit(`analytics-ingest:${ip}`, 600, 60))) {
    return json({ error: "rate_limited" }, 429);
  }

  try {
    const body = await req.json();
    const events: Event[] = Array.isArray(body?.events) ? body.events : [];
    if (events.length === 0) return json({ inserted: 0 });
    if (events.length > 500) return json({ error: "batch_too_large" }, 413);

    // Optional user context
    const auth = req.headers.get("Authorization");
    let user_id: string | null = null;
    if (auth) {
      const { data } = await admin.auth.getUser(auth.replace("Bearer ", ""));
      user_id = data.user?.id ?? null;
    }

    const rows = events
      .filter((e) => typeof e?.name === "string" && e.name.length <= 120)
      .map((e) => ({
        name: e.name,
        properties: e.props ?? {},
        session_id: e.session_id ?? null,
        path: e.path ?? null,
        user_id,
        created_at: e.ts ?? new Date().toISOString(),
      }));

    if (rows.length === 0) return json({ inserted: 0 });

    const { error } = await admin.from("events").insert(rows);
    if (error) throw error;
    return json({ inserted: rows.length });
  } catch (e) {
    console.error("analytics-ingest error", e);
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
