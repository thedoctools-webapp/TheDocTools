// Scheduled job: reads the checked-in stale-content report from the deployed
// site and opens a draft ticket in `content_tickets` for each entry. One
// ticket per tool per ISO week (idempotent).
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";

interface StaleEntry {
  id: string;
  ageDays: number;
  level: "warn" | "fail";
}
interface StaleReport {
  generatedAt: string;
  warnDays: number;
  failDays: number;
  entries: StaleEntry[];
}

function isoWeek(d: Date): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = await requirePlatformAdminOrCronRequest(req);
  if (authDenied) return authDenied;

  try {
    const reportUrl =
      Deno.env.get("STALE_REPORT_URL") ??
      "https://thedoctools.lovable.app/docs/content/reports/stale.json";

    const res = await fetch(reportUrl, { headers: { Accept: "application/json" } });
    if (!res.ok) {
      const body = await res.text();
      return new Response(
        JSON.stringify({ error: "Failed to fetch report", status: res.status, details: body }),
        { status: res.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const report = (await res.json()) as StaleReport;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const week = isoWeek(new Date());
    const rows = report.entries.map((e) => ({
      tool_id: e.id,
      level: e.level,
      age_days: e.ageDays,
      iso_week: week,
      status: "open" as const,
    }));

    let inserted = 0;
    if (rows.length) {
      // onConflict on (tool_id, iso_week) makes reruns within a week idempotent.
      const { error, count } = await supabase
        .from("content_tickets")
        .upsert(rows, { onConflict: "tool_id,iso_week", ignoreDuplicates: true, count: "exact" });
      if (error) {
        return new Response(
          JSON.stringify({ error: "insert failed", details: error.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      inserted = count ?? 0;
    }

    return new Response(
      JSON.stringify({
        ok: true,
        week,
        entriesConsidered: report.entries.length,
        ticketsInserted: inserted,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "unexpected", details: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
