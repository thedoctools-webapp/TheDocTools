// Wave F | Prompt evaluation harness.
//
// Admin-only. Given a prompt row from ai_prompts and a dataset from
// ai_eval_datasets, runs the prompt across every dataset row via Lovable
// AI Gateway and scores the outputs against `expected` heuristics.
//
// Body: { prompt_id: uuid, dataset_id: uuid, model?: string }

import { generateText } from "npm:ai@4.3.19";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createLovableAiGatewayProvider } from "../_shared/ai-gateway.ts";
import { createOtelLogger } from "../_shared/logger.ts";
import { hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const DEFAULT_MODEL = "google/gemini-2.5-flash";

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
}

function renderTemplate(tpl: string, vars: Record<string, unknown>): string {
  return tpl.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
    const v = vars[k];
    return v === undefined || v === null ? "" : String(v);
  });
}

/**
 * Score an output against expected text. If `expected` is a string, score is
 * the fraction of its non-trivial tokens present in the output. If it's an
 * array, score is the fraction of items substring-matched. 1.0 = perfect.
 */
function scoreOutput(output: string, expected: unknown): number {
  if (typeof expected === "string") {
    const tokens = expected.toLowerCase().split(/\W+/).filter((t) => t.length > 3);
    if (tokens.length === 0) return output.toLowerCase().includes(expected.toLowerCase()) ? 1 : 0;
    const out = output.toLowerCase();
    const hits = tokens.filter((t) => out.includes(t)).length;
    return hits / tokens.length;
  }
  if (Array.isArray(expected)) {
    if (expected.length === 0) return 0;
    const out = output.toLowerCase();
    const hits = expected.filter((e) => out.includes(String(e).toLowerCase())).length;
    return hits / expected.length;
  }
  return 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, { status: 405 });

  const logger = createOtelLogger({ serviceName: "evaluate-prompt" });
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) return json({ error: "missing_lovable_api_key" }, { status: 500 });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, { status: 401 });
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  const { data: authData } = await admin.auth.getUser(authHeader.slice(7));
  const userId = authData?.user?.id;
  if (!userId) return json({ error: "unauthorized" }, { status: 401 });

  // Admin gate
  const { data: isAdmin } = await admin.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!hasVerifiedAdminSession(Boolean(isAdmin), authHeader)) {
    return json({ error: "forbidden" }, { status: 403 });
  }

  let body: { prompt_id?: string; dataset_id?: string; model?: string };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, { status: 400 }); }
  if (!body.prompt_id || !body.dataset_id) {
    return json({ error: "prompt_id_and_dataset_id_required" }, { status: 400 });
  }

  const [{ data: promptRow }, { data: datasetRow }] = await Promise.all([
    admin.from("ai_prompts").select("id, slug, version, system_prompt, user_template").eq("id", body.prompt_id).maybeSingle(),
    admin.from("ai_eval_datasets").select("id, slug, rows").eq("id", body.dataset_id).maybeSingle(),
  ]);
  if (!promptRow) return json({ error: "prompt_not_found" }, { status: 404 });
  if (!datasetRow) return json({ error: "dataset_not_found" }, { status: 404 });

  const rows: Array<{ variables?: Record<string, unknown>; expected?: unknown }> =
    Array.isArray(datasetRow.rows) ? datasetRow.rows : [];
  if (rows.length === 0) return json({ error: "dataset_empty" }, { status: 400 });

  // Create pending evaluation row
  const evalId = crypto.randomUUID();
  await admin.from("ai_evaluations").insert({
    id: evalId,
    prompt_version_id: promptRow.id,
    dataset_id: datasetRow.id,
    status: "running",
    created_by: userId,
  });

  const modelId = body.model ?? DEFAULT_MODEL;
  const gateway = createLovableAiGatewayProvider(apiKey);
  const results: Array<{ index: number; score: number; output: string; expected: unknown; error?: string }> = [];

  try {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const vars = row.variables ?? {};
      const system = promptRow.system_prompt ? renderTemplate(promptRow.system_prompt, vars) : undefined;
      const prompt = renderTemplate(promptRow.user_template, vars);
      try {
        const result = await generateText({ model: gateway(modelId), system, prompt });
        const score = scoreOutput(result.text, row.expected);
        results.push({ index: i, score, output: result.text.slice(0, 2000), expected: row.expected });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        results.push({ index: i, score: 0, output: "", expected: row.expected, error: message });
      }
    }

    const avg = results.reduce((a, r) => a + r.score, 0) / results.length;
    await admin.from("ai_evaluations").update({
      status: "completed",
      score: Number(avg.toFixed(4)),
      breakdown: { model: modelId, prompt_slug: promptRow.slug, prompt_version: promptRow.version, count: results.length, results },
      finished_at: new Date().toISOString(),
    }).eq("id", evalId);

    logger.info("evaluation_completed", { eval_id: evalId, score: avg, count: results.length });
    return json({ eval_id: evalId, score: avg, count: results.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await admin.from("ai_evaluations").update({
      status: "failed", error: message, finished_at: new Date().toISOString(),
    }).eq("id", evalId);
    logger.error("evaluation_failed", { eval_id: evalId, error: message });
    return json({ error: "evaluation_failed", details: message, eval_id: evalId }, { status: 500 });
  }
});
