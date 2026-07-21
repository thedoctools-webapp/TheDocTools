// AI Workflow Engine | run entrypoint
// POST /ai-workflow-run { definition_slug, input, idempotency_key?, correlation_id? }
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface GraphNode { id: string; type: string; config?: Record<string, unknown>; next?: string[] }
interface Graph { nodes: GraphNode[]; start?: string }

function findStart(graph: Graph): GraphNode | null {
  if (graph.start) return graph.nodes.find(n => n.id === graph.start) ?? null;
  return graph.nodes[0] ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const auth = req.headers.get("Authorization") ?? "";
    const jwt = auth.replace(/^Bearer\s+/i, "");
    if (!jwt) return json({ error: "unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) return json({ error: "unauthorized" }, 401);
    const userId = userData.user.id;

    const body = await req.json().catch(() => ({}));
    const { definition_slug, input = {}, idempotency_key, correlation_id, priority = 100 } = body ?? {};
    if (!definition_slug || typeof definition_slug !== "string") {
      return json({ error: "definition_slug required" }, 400);
    }

    // Load active definition
    const { data: def, error: defErr } = await admin
      .from("ai_workflow_definitions")
      .select("id, graph, active")
      .eq("slug", definition_slug)
      .eq("active", true)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (defErr) return json({ error: defErr.message }, 500);
    if (!def) return json({ error: "definition not found or inactive" }, 404);

    const graph = (def.graph as Graph) ?? { nodes: [] };
    const start = findStart(graph);
    if (!start) return json({ error: "graph has no start node" }, 400);

    // Idempotency
    if (idempotency_key) {
      const { data: existing } = await admin
        .from("ai_workflow_runs")
        .select("*")
        .eq("user_id", userId)
        .eq("idempotency_key", idempotency_key)
        .maybeSingle();
      if (existing) return json({ run: existing, replayed: true }, 200);
    }

    // Create run
    const { data: run, error: runErr } = await admin
      .from("ai_workflow_runs")
      .insert({
        definition_id: def.id,
        user_id: userId,
        status: "queued",
        input,
        idempotency_key: idempotency_key ?? null,
        correlation_id: correlation_id ?? null,
        checkpoint: { visited: [] },
      })
      .select("*")
      .single();
    if (runErr) return json({ error: runErr.message }, 500);

    // First step + enqueue
    const { data: step, error: stepErr } = await admin
      .from("ai_workflow_steps")
      .insert({
        run_id: run.id,
        node_id: start.id,
        type: start.type,
        status: "queued",
        input,
      })
      .select("*")
      .single();
    if (stepErr) return json({ error: stepErr.message }, 500);

    await admin.from("ai_workflow_queue").insert({
      run_id: run.id,
      step_id: step.id,
      priority,
    });

    await admin.from("ai_workflow_events").insert({
      run_id: run.id,
      type: "run.created",
      payload: { definition_slug, start: start.id },
    });

    return json({ run, step }, 200);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
