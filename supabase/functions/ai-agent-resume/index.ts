// Wave M | Resume a paused agent run after a human decision.
//
// Given a run_id in `awaiting_approval`, re-invokes ai-agent-run with the
// original input. The approval wrapper now finds an `approved` row and
// lets the tool execute; rejected tools throw and the run fails cleanly.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, { status: 405 });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, { status: 401 });

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data: authData } = await admin.auth.getUser(authHeader.slice(7));
  if (!authData.user) return json({ error: "unauthorized" }, { status: 401 });
  const actorId = authData.user.id;

  const { run_id } = await req.json().catch(() => ({} as { run_id?: string }));
  if (!run_id) return json({ error: "run_id_required" }, { status: 400 });

  // Load the paused run
  const { data: run, error: runErr } = await admin
    .from("ai_agent_runs")
    .select("id, agent_id, user_id, tenant_id, input, status")
    .eq("id", run_id)
    .maybeSingle();
  if (runErr || !run) return json({ error: "run_not_found" }, { status: 404 });

  // Requester must be the run owner OR an admin. This is checked before anything
  // about the run is returned, and another person's run answers exactly like a
  // missing one, so a run id cannot be probed for its existence or status.
  const { data: isAdminRow } = await admin.rpc("has_role", {
    _user_id: actorId, _role: "admin",
  }).then((r) => ({ data: r.data as boolean | null }), () => ({ data: null }));
  if (run.user_id !== actorId && !hasVerifiedAdminSession(Boolean(isAdminRow), authHeader)) {
    return json({ error: "run_not_found" }, { status: 404 });
  }
  if (run.status !== "awaiting_approval") {
    return json({ error: "run_not_paused", status: run.status }, { status: 409 });
  }

  // Fetch agent slug + all decisions for this run.
  const { data: agent } = await admin
    .from("ai_agents").select("slug").eq("id", run.agent_id).maybeSingle();
  if (!agent) return json({ error: "agent_missing" }, { status: 404 });

  const { data: approvals } = await admin
    .from("ai_agent_approvals").select("tool_name, status").eq("run_id", run_id);
  const stillPending = (approvals ?? []).some((a) => a.status === "pending");
  if (stillPending) {
    return json({ error: "approvals_pending" }, { status: 409 });
  }

  // Mark old run as resumed → superseded so we don't leave stale state around.
  await admin.from("ai_agent_runs").update({
    status: "superseded",
    error: `resumed_by:${actorId}`,
  }).eq("id", run_id);

  // Re-invoke ai-agent-run as the original user via the trusted internal path.
  const input = (run.input as { input?: string })?.input ?? "";
  const invokeUrl = `${SUPABASE_URL}/functions/v1/ai-agent-run`;
  const resp = await fetch(invokeUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-invoker": SERVICE_ROLE,
    },
    body: JSON.stringify({
      agent_slug: agent.slug,
      input,
      tenant_id: run.tenant_id,
      user_id: run.user_id,
      metadata: { resumed_from: run_id, resumed_by: actorId },
    }),
  });

  const payload = await resp.json().catch(() => ({}));
  return json({ ok: resp.ok, resumed_from: run_id, invocation: payload }, { status: resp.status });
});
