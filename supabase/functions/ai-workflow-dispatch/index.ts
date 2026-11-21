// AI Workflow | dispatch: publish an event, start any triggered workflows.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { requirePlatformAdminRequest } from "../_shared/authz.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface Body {
  event_type: string;
  payload?: Record<string, unknown>;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = await requirePlatformAdminRequest(req);
  if (authDenied) return authDenied;
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const body = (await req.json().catch(() => ({}))) as Body;
  if (!body?.event_type) return json({ error: "missing_event_type" }, 400);
  const payload = body.payload ?? {};

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  const { data: triggers, error } = await admin
    .from("ai_workflow_triggers")
    .select("id, workflow_id, filter, input_template")
    .eq("event_type", body.event_type)
    .eq("enabled", true);
  if (error) return json({ error: error.message }, 500);

  const started: Array<{ trigger_id: string; run_id: string }> = [];
  for (const trig of triggers ?? []) {
    if (!matchesFilter(payload, trig.filter as Record<string, unknown>)) continue;
    const input = renderTemplate(trig.input_template, payload);
    const { data: run, error: rerr } = await admin.from("ai_workflow_runs").insert({
      definition_id: trig.workflow_id, input, status: "queued",
      correlation_id: `evt:${body.event_type}:${trig.id}`,
    }).select("id").single();
    if (rerr || !run) continue;

    // Bootstrap first step from graph.start
    const { data: def } = await admin.from("ai_workflow_definitions")
      .select("graph").eq("id", trig.workflow_id).single();
    const graph = def?.graph as { start?: string; nodes: Array<{ id: string; type: string }> } | null;
    const startId = graph?.start ?? graph?.nodes?.[0]?.id;
    const startNode = graph?.nodes?.find(n => n.id === startId);
    if (startNode) {
      const { data: step } = await admin.from("ai_workflow_steps").insert({
        run_id: run.id, node_id: startNode.id, type: startNode.type, status: "queued", input,
      }).select("id").single();
      if (step) {
        await admin.from("ai_workflow_queue").insert({
          run_id: run.id, step_id: step.id, priority: 100,
        });
      }
    }
    started.push({ trigger_id: trig.id, run_id: run.id });
  }

  return json({ ok: true, event_type: body.event_type, started });
});

function matchesFilter(payload: Record<string, unknown>, filter: Record<string, unknown>): boolean {
  for (const [k, v] of Object.entries(filter ?? {})) {
    if ((payload as any)[k] !== v) return false;
  }
  return true;
}

function renderTemplate(tpl: unknown, payload: Record<string, unknown>): unknown {
  if (typeof tpl === "string") {
    return tpl.replace(/\{\{\s*payload\.([^}\s]+)\s*\}\}/g, (_, k) => String((payload as any)[k] ?? ""));
  }
  if (Array.isArray(tpl)) return tpl.map(v => renderTemplate(v, payload));
  if (tpl && typeof tpl === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(tpl)) out[k] = renderTemplate(v, payload);
    return out;
  }
  return tpl;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
