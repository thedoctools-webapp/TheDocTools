// Wave 5 | Daily analytics rollup for the Category Engine.
// Rolls raw category_events into category_analytics_daily. Idempotent per day.
// Invoked by pg_cron on a daily schedule or manually by admins.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const denied = await requirePlatformAdminOrCronRequest(req);
  if (denied) return denied;

  try {
    const url = new URL(req.url);
    const dayParam = url.searchParams.get("day");
    if (dayParam && !/^\d{4}-\d{2}-\d{2}$/.test(dayParam)) {
      return Response.json({ error: "day must be YYYY-MM-DD" }, { status: 400, headers: corsHeaders });
    }
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Run yesterday by default to capture a full UTC day.
    const day = dayParam ?? new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);

    const { data, error } = await supabase.rpc("rollup_category_analytics", { _day: day });
    if (error) throw error;

    console.log(`[category-analytics-rollup] day=${day} rolled=${JSON.stringify(data)}`);
    return Response.json(
      { day, result: data },
      { headers: { ...corsHeaders, "content-type": "application/json" } },
    );
  } catch (err) {
    console.error("[category-analytics-rollup] error", err);
    return Response.json(
      { error: (err as Error).message },
      { status: 500, headers: corsHeaders },
    );
  }
});
