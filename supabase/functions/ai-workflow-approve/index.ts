// AI Workflow | resume a run waiting on human approval.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { canDecideWorkflowApproval } from "../_shared/authz.ts";
import { canDecideOwnRunApproval } from "../_shared/security-boundaries.ts";
import { activeRoles } from "../_shared/active-roles.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

interface Body {
  approval_id: string;
  decision: "approve" | "reject";
  reason?: string;
  data?: Record<string, unknown>;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: auth } }, auth: { persistSession: false },
  });
  const { data: userRes } = await userClient.auth.getUser();
  const user = userRes?.user;
  if (!user) return json({ error: "unauthenticated" }, 401);

  const body = (await req.json().catch(() => ({}))) as Body;
  if (!body?.approval_id || !["approve", "reject"].includes(body.decision)) {
    return json({ error: "invalid_body" }, 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  const { data: approval, error: aerr } = await admin.from("ai_workflow_approvals")
    .select("*").eq("id", body.approval_id).maybeSingle();
  if (aerr || !approval) return json({ error: "approval_not_found" }, 404);
  if (approval.status !== "pending") return json({ error: "already_decided" }, 409);

  const roleRows = await activeRoles(admin, user.id);
  const roles = new Set((roleRows ?? []).map((row) => String(row.role)));
  const isPlatformAdmin = roles.has("admin") || roles.has("super_admin");
  const matchesApproverRole = Boolean(approval.approver_role && roles.has(approval.approver_role));
  if (!canDecideWorkflowApproval({
    userId: user.id,
    approverId: approval.approver_id,
    matchesApproverRole,
    isPlatformAdmin,
  })) {
    return json({ error: "forbidden" }, 403);
  }

  // Nobody approves a run they started themselves, whatever role they hold.
  const { data: ownerRow } = await admin.from("ai_workflow_runs")
    .select("user_id").eq("id", approval.run_id).maybeSingle();
  if (!canDecideOwnRunApproval(ownerRow?.user_id ?? null, user.id, body.decision)) {
    return json({ error: "cannot_approve_own_run" }, 403);
  }

  const { error: decideError } = await admin.from("ai_workflow_approvals").update({
    status: body.decision === "approve" ? "approved" : "rejected",
    decision: body.data ?? {},
    reason: body.reason ?? null,
    decided_at: new Date().toISOString(),
    decided_by: user.id,
  }).eq("id", approval.id);
  if (decideError) return json({ error: "decision_not_saved" }, 403);

  await admin.from("ai_workflow_events").insert({
    run_id: approval.run_id, step_id: approval.step_id, type: `approval.${body.decision}`,
    payload: { approval_id: approval.id, by: user.id, reason: body.reason ?? null },
  });

  // Resume: mark the waiting step succeeded and enqueue successors.
  const { data: step } = await admin.from("ai_workflow_steps")
    .select("*").eq("id", approval.step_id).maybeSingle();
  if (!step) return json({ ok: true, resumed: false, note: "step_missing" });

  const { data: run } = await admin.from("ai_workflow_runs")
    .select("*, ai_workflow_definitions!inner(graph)").eq("id", approval.run_id).single();
  const graph = run?.ai_workflow_definitions?.graph as { nodes: Array<{ id: string; type: string; next?: string[] }> };
  const node = graph?.nodes?.find(n => n.id === step.node_id);

  if (body.decision === "reject") {
    await admin.from("ai_workflow_steps").update({
      status: "failed", finished_at: new Date().toISOString(),
      error: { message: "rejected_by_approver", reason: body.reason ?? null },
    }).eq("id", step.id);
    await admin.from("ai_workflow_runs").update({
      status: "failed", finished_at: new Date().toISOString(),
      error: { message: "rejected_by_approver", approval_id: approval.id },
    }).eq("id", approval.run_id);
    return json({ ok: true, resumed: false, terminated: true });
  }

  const output = { approved: true, data: body.data ?? {} };
  await admin.from("ai_workflow_steps").update({
    status: "succeeded", output, finished_at: new Date().toISOString(),
  }).eq("id", step.id);

  const successors = node?.next ?? [];
  if (successors.length === 0) {
    await admin.from("ai_workflow_runs").update({
      status: "succeeded", output, finished_at: new Date().toISOString(),
    }).eq("id", approval.run_id);
  } else {
    for (const nid of successors) {
      const succ = graph.nodes.find(n => n.id === nid);
      if (!succ) continue;
      const { data: newStep } = await admin.from("ai_workflow_steps").insert({
        run_id: approval.run_id, node_id: nid, type: succ.type, status: "queued", input: output,
      }).select("*").single();
      if (newStep) {
        await admin.from("ai_workflow_queue").insert({
          run_id: approval.run_id, step_id: newStep.id, priority: 100,
        });
      }
    }
  }

  return json({ ok: true, resumed: true });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
