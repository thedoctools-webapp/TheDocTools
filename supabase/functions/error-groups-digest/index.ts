// Wave U | Weekly admin digest of top error groups from public.error_groups.
// Cron-triggered. Aggregates the past 7 days of activity and enqueues an
// in-app notification for every admin summarizing the top offenders.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const denied = requireCronAuth(req, "error-groups-digest", corsHeaders);
  if (denied) return denied;


  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: groups, error } = await supabase
      .from("error_groups")
      .select("id, service, level, message, event_count, first_seen_at, last_seen_at, resolved_at")
      .gte("last_seen_at", since)
      .order("event_count", { ascending: false })
      .limit(10);

    if (error) throw error;

    const rows = groups ?? [];
    if (rows.length === 0) {
      return json({ ok: true, dispatched: 0, reason: "no_activity" });
    }

    const totalEvents = rows.reduce((sum, g) => sum + Number(g.event_count ?? 0), 0);
    const openCount = rows.filter((g) => !g.resolved_at).length;
    const topLines = rows.slice(0, 5).map(
      (g, i) => `${i + 1}. [${g.level}] ${g.service ?? "unknown"} - ${g.event_count} events | ${(g.message ?? "").slice(0, 80)}`,
    ).join("\n");

    const { data: admins } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    const adminRows = (admins ?? []).map((a: { user_id: string }) => ({
      user_id: a.user_id,
      type: "error_group_weekly_digest",
      title: `Weekly error digest: ${rows.length} groups, ${totalEvents} events`,
      body: `${openCount} still open. Top offenders:\n${topLines}`,
      link: "/admin/errors",
      payload: {
        window_days: 7,
        groups: rows.length,
        events: totalEvents,
        open: openCount,
        top: rows.slice(0, 5).map((g) => ({
          id: g.id,
          service: g.service,
          level: g.level,
          count: g.event_count,
          message: g.message,
        })),
      },
    }));

    if (adminRows.length) {
      const { error: insErr } = await supabase.from("notifications").insert(adminRows);
      if (insErr) throw insErr;
    }

    return json({ ok: true, dispatched: adminRows.length, groups: rows.length, events: totalEvents });
  } catch (e) {
    console.error("error-groups-digest failed", e);
    return json({ ok: false, error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
