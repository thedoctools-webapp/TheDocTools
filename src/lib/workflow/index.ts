// Phase 16 | Workflow & Approval Engine SDK.
// Client helpers for starting workflow instances and transitioning between
// states defined by an active workflow_definition.
import { supabase } from "@/integrations/supabase/client";

export interface WorkflowState { key: string; label: string; terminal?: boolean }
export interface WorkflowTransition { from: string; to: string; action: string; requiresRole?: string }
export interface WorkflowDefinition {
  id: string;
  slug: string;
  content_type: string;
  version: number;
  states: WorkflowState[];
  transitions: WorkflowTransition[];
  approval_rules: Record<string, unknown> | null;
  active: boolean;
}

export interface WorkflowInstance {
  id: string;
  definition_id: string;
  target_type: string;
  target_id: string;
  current_state: string;
  assigned_to: string | null;
  initiated_by: string | null;
  due_at: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export async function listDefinitions(): Promise<WorkflowDefinition[]> {
  const { data, error } = await supabase
    .from("workflow_definitions")
    .select("*")
    .order("slug");
  if (error) throw error;
  return (data ?? []) as unknown as WorkflowDefinition[];
}

export async function getActiveDefinition(slug: string): Promise<WorkflowDefinition | null> {
  const { data, error } = await supabase
    .from("workflow_definitions")
    .select("*")
    .eq("slug", slug)
    .eq("active", true)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as WorkflowDefinition) ?? null;
}

export async function startInstance(input: {
  definitionSlug: string;
  targetType: string;
  targetId: string;
  assignedTo?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<WorkflowInstance> {
  const def = await getActiveDefinition(input.definitionSlug);
  if (!def) throw new Error(`No active workflow definition for ${input.definitionSlug}`);
  const first = def.states?.[0]?.key ?? "draft";
  const user = (await supabase.auth.getUser()).data.user;
  const { data, error } = await supabase
    .from("workflow_instances")
    .insert({
      definition_id: def.id,
      target_type: input.targetType,
      target_id: input.targetId,
      current_state: first,
      assigned_to: input.assignedTo ?? null,
      initiated_by: user?.id ?? null,
      metadata: input.metadata ?? {},
    } as never)
    .select("*")
    .single();
  if (error) throw error;
  return data as unknown as WorkflowInstance;
}

export async function transition(instanceId: string, action: string, reason?: string): Promise<WorkflowInstance> {
  const { data: inst, error: e1 } = await supabase
    .from("workflow_instances")
    .select("*, workflow_definitions!inner(*)")
    .eq("id", instanceId)
    .single();
  if (e1) throw e1;
  const def = (inst as unknown as { workflow_definitions: WorkflowDefinition }).workflow_definitions;
  const from = (inst as unknown as WorkflowInstance).current_state;
  const t = (def.transitions ?? []).find((x) => x.from === from && x.action === action);
  if (!t) throw new Error(`Action "${action}" not allowed from "${from}"`);
  const user = (await supabase.auth.getUser()).data.user;
  const { data: updated, error: e2 } = await supabase
    .from("workflow_instances")
    .update({ current_state: t.to, updated_at: new Date().toISOString() } as never)
    .eq("id", instanceId)
    .select("*")
    .single();
  if (e2) throw e2;
  await supabase.from("workflow_transitions").insert({
    instance_id: instanceId,
    from_state: from,
    to_state: t.to,
    actor_id: user?.id ?? null,
    action,
    reason: reason ?? null,
  } as never);
  return updated as unknown as WorkflowInstance;
}

export async function listInstancesAssignedToMe(): Promise<WorkflowInstance[]> {
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) return [];
  const { data, error } = await supabase
    .from("workflow_instances")
    .select("*")
    .eq("assigned_to", user.id)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as WorkflowInstance[];
}

export async function listInstancesForTarget(targetType: string, targetId: string): Promise<WorkflowInstance[]> {
  const { data, error } = await supabase
    .from("workflow_instances")
    .select("*")
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as WorkflowInstance[];
}
