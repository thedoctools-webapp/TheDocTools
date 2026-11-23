// Lifecycle email tick | intended to run daily via pg_cron.
// Finds signed-up users whose account age matches D1/D7/D14 milestones and
// enqueues a lifecycle email through the outbox for the existing sender.
//
// This function is intentionally small: it selects candidates, records the
// send in `email_logs`, and enqueues a payload the `send-email` function
// already knows how to consume.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";

interface Candidate {
  id: string;
  email: string;
  day: 1 | 7 | 14;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = await requirePlatformAdminOrCronRequest(req);
  if (authDenied) return authDenied;

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(SUPABASE_URL, SERVICE_KEY);

  const now = new Date();
  const dayWindow = (day: number) => {
    const start = new Date(now.getTime() - (day + 1) * 24 * 60 * 60 * 1000);
    const end = new Date(now.getTime() - day * 24 * 60 * 60 * 1000);
    return { start: start.toISOString(), end: end.toISOString() };
  };

  const results: Candidate[] = [];

  for (const day of [1, 7, 14] as const) {
    const { start, end } = dayWindow(day);
    const { data, error } = await admin
      .from("profiles")
      .select("id, email, created_at")
      .gte("created_at", start)
      .lt("created_at", end);
    if (error) {
      console.error(`lifecycle query failed for D${day}`, error);
      continue;
    }
    for (const row of data ?? []) {
      if (!row.email) continue;
      results.push({ id: row.id, email: row.email, day });
    }
  }

  let enqueued = 0;
  for (const c of results) {
    const template =
      c.day === 1
        ? "lifecycle_d1_activation"
        : c.day === 7
        ? "lifecycle_d7_time_saved"
        : "lifecycle_d14_workflow";

    // Dedupe: skip if we already logged this template for this user.
    const { data: existing } = await admin
      .from("email_logs")
      .select("id")
      .eq("recipient", c.email)
      .eq("template_key", template)
      .maybeSingle();
    if (existing) continue;

    const { error: enqueueErr } = await admin.rpc("enqueue_outbox", {
      _topic: "email.lifecycle",
      _payload: { user_id: c.id, email: c.email, template },
      _aggregate_type: "profile",
      _aggregate_id: c.id,
    });
    if (enqueueErr) {
      console.error("enqueue failed", enqueueErr);
      continue;
    }
    await admin.from("email_logs").insert({
      recipient: c.email,
      template_key: template,
      status: "queued",
    });
    enqueued += 1;
  }

  return new Response(
    JSON.stringify({ ok: true, candidates: results.length, enqueued }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
  );
});
