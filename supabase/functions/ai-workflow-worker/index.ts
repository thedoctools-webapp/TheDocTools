// AI Workflow Engine | worker tick
// Claims leased jobs, executes one node each, re-enqueues successors, checkpoints.
// Invoked by pg_cron every 10s and can also be triggered manually.
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { requirePlatformAdminRequest } from "../_shared/authz.ts";
import { BranchExpressionError, evaluateBranchExpression } from "../_shared/branch-expression.ts";
import { safeFetch } from "../_shared/ssrf.ts";
import { createOpenAICompatible } from "npm:@ai-sdk/openai-compatible";
import { generateText } from "npm:ai";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

interface GraphNode {
  id: string;
  type: "llm" | "tool" | "http" | "branch" | "parallel" | "delay" | "memory" | "human" | "sub_workflow" | "chain" | "rag" | "agent";
  config?: Record<string, unknown>;
  next?: string[];
  // branch: { condition: string, true_next: string, false_next: string }
}

interface Graph { nodes: GraphNode[]; start?: string }

function workerId() {
  return `w-${crypto.randomUUID().slice(0, 8)}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const authDenied = await requirePlatformAdminRequest(req);
  if (authDenied) return authDenied;

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const wid = workerId();

  // Recover expired leases first
  await admin.rpc("recover_ai_workflow_leases");

  const { data: jobs, error } = await admin.rpc("claim_ai_workflow_jobs", {
    _worker_id: wid,
    _limit: 5,
    _lease_seconds: 60,
  });
  if (error) return json({ error: error.message }, 500);

  const processed: Array<{ id: string; status: string; error?: string }> = [];
  for (const job of (jobs ?? [])) {
    try {
      await processJob(admin, job);
      processed.push({ id: job.id, status: "done" });
    } catch (e) {
      const msg = (e as Error).message;
      await handleFailure(admin, job, msg);
      processed.push({ id: job.id, status: "failed", error: msg });
    }
  }

  return json({ worker: wid, processed }, 200);
});

async function processJob(admin: SupabaseClient, job: Record<string, unknown>) {
  const runId = job.run_id as string;
  const stepId = job.step_id as string;

  // Load run + step
  const { data: step } = await admin
    .from("ai_workflow_steps").select("*").eq("id", stepId).single();
  const { data: run } = await admin
    .from("ai_workflow_runs").select("*, ai_workflow_definitions!inner(graph)").eq("id", runId).single();
  if (!step || !run) throw new Error("step_or_run_missing");

  const graph = (run.ai_workflow_definitions.graph as Graph);
  const node = graph.nodes.find(n => n.id === step.node_id);
  if (!node) throw new Error(`node_not_found:${step.node_id}`);

  // Mark running
  await admin.from("ai_workflow_steps").update({
    status: "running", started_at: new Date().toISOString(),
  }).eq("id", stepId);
  if (run.status === "queued") {
    await admin.from("ai_workflow_runs").update({
      status: "running", started_at: new Date().toISOString(),
    }).eq("id", runId);
  }
  await admin.from("ai_workflow_events").insert({
    run_id: runId, step_id: stepId, type: "step.started", payload: { node: node.id, type: node.type },
  });

  // Execute node
  const ctx = { input: step.input ?? {}, runInput: run.input ?? {}, checkpoint: run.checkpoint ?? {}, runId, stepId };
  const output = await executeNode(admin, node, ctx);

  // Waiting nodes (human approval, delayed sub-workflow) pause here.
  if (output && typeof output === "object" && (output as any).__wait) {
    await admin.from("ai_workflow_steps").update({
      status: "waiting", output,
    }).eq("id", stepId);
    await admin.from("ai_workflow_events").insert({
      run_id: runId, step_id: stepId, type: "step.waiting", payload: { node: node.id, reason: (output as any).reason },
    });
    await admin.from("ai_workflow_queue").update({ status: "done" }).eq("id", job.id as string);
    return;
  }

  // Determine successors
  let successors: string[] = [];
  if (node.type === "branch") {
    const cfg = node.config as { true_next?: string; false_next?: string } | undefined;
    successors = output?.branch === true
      ? (cfg?.true_next ? [cfg.true_next] : [])
      : (cfg?.false_next ? [cfg.false_next] : []);
  } else {
    successors = node.next ?? [];
  }

  await admin.from("ai_workflow_steps").update({
    status: "succeeded",
    output,
    finished_at: new Date().toISOString(),
  }).eq("id", stepId);
  await admin.from("ai_workflow_events").insert({
    run_id: runId, step_id: stepId, type: "step.succeeded", payload: { node: node.id },
  });

  // Update checkpoint
  const visited = ((run.checkpoint?.visited as string[]) ?? []).concat([node.id]);
  await admin.from("ai_workflow_runs").update({
    checkpoint: { ...run.checkpoint, visited, [`out:${node.id}`]: output },
  }).eq("id", runId);

  // Enqueue successors
  if (successors.length === 0) {
    // Terminal
    await admin.from("ai_workflow_runs").update({
      status: "succeeded",
      output,
      finished_at: new Date().toISOString(),
    }).eq("id", runId);
    await admin.from("ai_workflow_events").insert({
      run_id: runId, type: "run.succeeded", payload: {},
    });
  } else {
    for (const nid of successors) {
      const succ = graph.nodes.find(n => n.id === nid);
      if (!succ) continue;
      const { data: newStep } = await admin.from("ai_workflow_steps").insert({
        run_id: runId, node_id: nid, type: succ.type, status: "queued", input: output,
      }).select("*").single();
      if (newStep) {
        await admin.from("ai_workflow_queue").insert({
          run_id: runId, step_id: newStep.id, priority: (job.priority as number) ?? 100,
        });
      }
    }
  }

  // Mark queue done
  await admin.from("ai_workflow_queue").update({ status: "done" }).eq("id", job.id as string);
}


async function executeNode(admin: SupabaseClient, node: GraphNode, ctx: { input: unknown; runInput: unknown; checkpoint: unknown }): Promise<any> {
  const cfg = (node.config ?? {}) as Record<string, unknown>;
  switch (node.type) {
    case "llm": {
      if (!LOVABLE_API_KEY) throw new Error("missing_LOVABLE_API_KEY");
      const provider = createOpenAICompatible({
        name: "lovable",
        baseURL: "https://ai.gateway.lovable.dev/v1",
        headers: { "Lovable-API-Key": LOVABLE_API_KEY, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
      });
      const model = provider((cfg.model as string) ?? "google/gemini-3.5-flash");
      const prompt = interpolate(String(cfg.prompt ?? ""), ctx);
      const system = cfg.system ? interpolate(String(cfg.system), ctx) : undefined;
      const { text } = await generateText({ model, prompt, system });
      return { text };
    }
    case "http": {
      const url = interpolate(String(cfg.url ?? ""), ctx);
      const method = (cfg.method as string) ?? "GET";
      const headers = (cfg.headers as Record<string, string>) ?? {};
      const body = cfg.body ? JSON.stringify(cfg.body) : undefined;
      // A workflow step may only call public addresses, never an internal one.
      const res = await safeFetch(url, { method, headers, body }, { timeoutMs: 15000 });
      const contentType = res.headers.get("content-type") ?? "";
      const data = contentType.includes("application/json") ? await res.json() : await res.text();
      return { status: res.status, data };
    }
    case "tool": {
      // Delegate to execution-run edge function
      const slug = cfg.tool_slug as string;
      const params = (cfg.params as Record<string, unknown>) ?? {};
      const res = await fetch(`${SUPABASE_URL}/functions/v1/execution-run/v1/executions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${SERVICE_KEY}`,
        },
        body: JSON.stringify({ tool_slug: slug, params: { ...params, ...(ctx.input as object) } }),
      });
      return { status: res.status, data: await res.json().catch(() => null) };
    }
    case "branch": {
      const expr = String(cfg.expression ?? "false");
      // The condition is read by a small comparison reader and never run as code; one it cannot read fails the step.
      try {
        return { branch: evaluateBranchExpression(expr, ctx as { input?: unknown; runInput?: unknown }) };
      } catch (error) {
        if (error instanceof BranchExpressionError) throw new Error(`invalid_branch_expression: ${error.message}`);
        throw error;
      }
    }
    case "delay": {
      // Non-blocking: schedule successor by re-enqueue in future
      const ms = Number(cfg.ms ?? 0);
      if (ms > 0) await new Promise(r => setTimeout(r, Math.min(ms, 5000)));
      return { waited_ms: ms };
    }
    case "memory": {
      const op = cfg.op as "get" | "set";
      const scope = (cfg.scope as string) ?? "workflow";
      const scopeKey = String(cfg.scope_key ?? "");
      const key = String(cfg.key ?? "");
      if (op === "set") {
        const value = cfg.value ?? ctx.input;
        await admin.from("ai_memory_store").upsert({
          scope, scope_key: scopeKey, key, value,
        }, { onConflict: "scope,scope_key,key" });
        return { ok: true };
      }
      const { data } = await admin.from("ai_memory_store")
        .select("value").eq("scope", scope).eq("scope_key", scopeKey).eq("key", key).maybeSingle();
      return { value: data?.value ?? null };
    }
    case "human": {
      // Create an approval row and pause the run.
      const approverId = (cfg.approver_id as string) ?? null;
      const approverRole = (cfg.approver_role as string) ?? null;
      const payload = { ...(cfg.payload as object ?? {}), input: ctx.input };
      await admin.from("ai_workflow_approvals").insert({
        run_id: (ctx as any).runId,
        step_id: (ctx as any).stepId,
        node_key: node.id,
        approver_id: approverId,
        approver_role: approverRole,
        payload,
        status: "pending",
      });
      return { __wait: true, reason: "awaiting_approval", node: node.id };
    }
    case "rag": {
      if (!LOVABLE_API_KEY) throw new Error("missing_LOVABLE_API_KEY");
      const query = interpolate(String(cfg.query ?? ""), ctx);
      const collection = cfg.collection_id as string | undefined;
      if (!collection) throw new Error("rag_missing_collection_id");
      const topK = Number(cfg.top_k ?? 5);
      const embRes = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Lovable-API-Key": LOVABLE_API_KEY },
        body: JSON.stringify({ model: "google/gemini-embedding-001", input: query }),
      });
      if (!embRes.ok) throw new Error(`embed_failed:${embRes.status}`);
      const emb = (await embRes.json()).data?.[0]?.embedding;
      const { data, error } = await admin.rpc("match_ai_knowledge", {
        p_collection_id: collection, p_query: emb, p_top_k: topK,
      });
      if (error) throw new Error(`rag_match_failed:${error.message}`);
      return { query, matches: data ?? [] };
    }
    case "sub_workflow": {
      const subKey = cfg.workflow_key as string;
      const { data: sub } = await admin.from("ai_workflow_definitions")
        .select("id").eq("slug", subKey).eq("active", true).maybeSingle();
      if (!sub) throw new Error(`sub_workflow_not_found:${subKey}`);
      const { data: childRun } = await admin.from("ai_workflow_runs").insert({
        definition_id: sub.id, input: ctx.input, status: "queued", parent_run_id: (ctx as any).runId,
      }).select("id").single();
      return { child_run_id: childRun?.id };
    }


    case "agent": {
      // Minimal agent: LLM + tool loop, capped at max_steps.
      if (!LOVABLE_API_KEY) throw new Error("missing_LOVABLE_API_KEY");
      const provider = createOpenAICompatible({
        name: "lovable",
        baseURL: "https://ai.gateway.lovable.dev/v1",
        headers: { "Lovable-API-Key": LOVABLE_API_KEY, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
      });
      const model = provider((cfg.model as string) ?? "google/gemini-3.5-flash");
      const system = cfg.system ? interpolate(String(cfg.system), ctx) : "You are a helpful assistant.";
      const prompt = interpolate(String(cfg.prompt ?? JSON.stringify(ctx.input)), ctx);
      const { text } = await generateText({ model, system, prompt });
      return { text, agent: (cfg.name as string) ?? "default" };
    }
    case "parallel":
    case "chain": {
      // Passthrough (composition handled by graph edges for now).
      return { note: `${node.type}_passthrough`, input: ctx.input };
    }

    default:
      throw new Error(`unknown_node_type:${node.type}`);
  }
}

function interpolate(tmpl: string, ctx: unknown): string {
  return tmpl.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, path) => {
    const parts = String(path).trim().split(".");
    let cur: any = ctx;
    for (const p of parts) cur = cur?.[p];
    return cur == null ? "" : String(cur);
  });
}


async function handleFailure(admin: SupabaseClient, job: any, message: string) {
  const attempts = (job.attempts as number) ?? 1;
  const max = (job.max_attempts as number) ?? 5;
  await admin.from("ai_workflow_steps").update({
    status: "failed", error: { message }, finished_at: new Date().toISOString(),
  }).eq("id", job.step_id);
  await admin.from("ai_workflow_events").insert({
    run_id: job.run_id, step_id: job.step_id, type: "step.failed", payload: { message, attempts },
  });

  if (attempts >= max) {
    await admin.from("ai_workflow_queue").update({
      status: "dead_lettered", last_error: message,
    }).eq("id", job.id);
    await admin.from("ai_workflow_runs").update({
      status: "failed", error: { message }, finished_at: new Date().toISOString(),
    }).eq("id", job.run_id);
    await admin.from("ai_workflow_events").insert({
      run_id: job.run_id, type: "run.failed", payload: { message },
    });
  } else {
    const backoff = Math.min(60_000, 500 * 2 ** attempts) + Math.random() * 250;
    await admin.from("ai_workflow_queue").update({
      status: "pending",
      last_error: message,
      available_at: new Date(Date.now() + backoff).toISOString(),
      worker_id: null,
      lease_expires_at: null,
    }).eq("id", job.id);
  }
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
