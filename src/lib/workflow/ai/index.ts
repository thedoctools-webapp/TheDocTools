// AI Workflow Engine | client SDK
import { supabase } from "@/integrations/supabase/client";

export interface AiWorkflowRun {
  id: string;
  definition_id: string;
  status: "queued" | "running" | "waiting" | "succeeded" | "failed" | "canceled" | "timed_out" | "dead_lettered";
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  error: { message: string } | null;
  checkpoint: Record<string, unknown>;
  correlation_id: string | null;
  idempotency_key: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface AiWorkflowStep {
  id: string;
  run_id: string;
  node_id: string;
  type: string;
  status: string;
  attempt: number;
  input: unknown;
  output: unknown;
  error: unknown;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export async function startAiWorkflow(input: {
  definitionSlug: string;
  input?: Record<string, unknown>;
  idempotencyKey?: string;
  correlationId?: string;
  priority?: number;
}): Promise<{ run: AiWorkflowRun; step: AiWorkflowStep | null; replayed?: boolean }> {
  const { data, error } = await supabase.functions.invoke("ai-workflow-run", {
    body: {
      definition_slug: input.definitionSlug,
      input: input.input ?? {},
      idempotency_key: input.idempotencyKey,
      correlation_id: input.correlationId,
      priority: input.priority ?? 100,
    },
  });
  if (error) throw error;
  return data as { run: AiWorkflowRun; step: AiWorkflowStep | null; replayed?: boolean };
}

export async function getAiRun(id: string): Promise<AiWorkflowRun | null> {
  const { data, error } = await supabase.from("ai_workflow_runs").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as unknown as AiWorkflowRun) ?? null;
}

export async function listAiRunSteps(runId: string): Promise<AiWorkflowStep[]> {
  const { data, error } = await supabase
    .from("ai_workflow_steps")
    .select("*")
    .eq("run_id", runId)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as unknown as AiWorkflowStep[];
}

export async function listAiRunEvents(runId: string) {
  const { data, error } = await supabase
    .from("ai_workflow_events")
    .select("*")
    .eq("run_id", runId)
    .order("created_at");
  if (error) throw error;
  return data ?? [];
}

export async function listMyAiRuns(limit = 50): Promise<AiWorkflowRun[]> {
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) return [];
  const { data, error } = await supabase
    .from("ai_workflow_runs")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as AiWorkflowRun[];
}

export async function cancelAiRun(id: string) {
  const { error } = await supabase
    .from("ai_workflow_runs")
    .update({ status: "canceled", finished_at: new Date().toISOString() } as never)
    .eq("id", id);
  if (error) throw error;
}
