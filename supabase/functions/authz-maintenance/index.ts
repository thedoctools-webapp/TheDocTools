// Wave 5 | Authorization platform maintenance job.
// Called on a schedule (cron) or manually with the service role.
// - Expires role bindings past valid_until (emits authz.role_binding.revoked via trigger)
// - Expires break-glass grants past expires_at
// - Prunes the decision cache
// - Prunes the decision log beyond the configured retention window

import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireCronAuth } from "../_shared/cronAuth.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const DEFAULT_RETAIN_DAYS = Number(Deno.env.get("AUTHZ_LOG_RETAIN_DAYS") ?? "90");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const denied = requireCronAuth(req, "authz-maintenance", corsHeaders);
  if (denied) return denied;


  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const started = Date.now();
  const params = new URL(req.url).searchParams;
  const retainDays = Number(params.get("retain_days") ?? DEFAULT_RETAIN_DAYS);

  const results: Record<string, number | string> = {};

  const tasks: Array<[string, () => Promise<{ data: unknown; error: unknown }>]> = [
    ["expired_role_bindings", () => admin.rpc("authz_expire_role_bindings")],
    ["expired_break_glass", () => admin.rpc("authz_expire_break_glass")],
    ["pruned_decision_cache", () => admin.rpc("authz_prune_decision_cache")],
    [
      "pruned_decision_log",
      () => admin.rpc("authz_prune_decision_log", { _retain_days: retainDays }),
    ],
  ];

  for (const [key, run] of tasks) {
    const { data, error } = await run();
    if (error) {
      const message = (error as { message?: string }).message ?? String(error);
      results[key] = `error: ${message}`;
      console.error(`[authz-maintenance] ${key} failed`, message);
    } else {
      results[key] = typeof data === "number" ? data : 0;
    }
  }

  const body = {
    ok: true,
    duration_ms: Date.now() - started,
    retain_days: retainDays,
    results,
  };

  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
