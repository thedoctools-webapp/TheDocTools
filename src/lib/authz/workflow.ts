// Volume 4 | Workflow client
// Thin wrapper around workflow_definitions / workflow_instances / workflow_transitions
// and the SECURITY DEFINER public.workflow_transition() function.

import { supabase } from "@/integrations/supabase/client";
import { requireCan } from "./can";

export type WorkflowContentType =
  | "tool" | "page" | "blog_post" | "ai_run" | "gdpr_request";

export interface CreateInstanceInput {
  definition_slug: string;
  target_type: WorkflowContentType;
  target_id: string;
  org_id?: string | null;
  initial_state: string;
  assigned_to?: string | null;
  due_at?: string | null;
  metadata?: Record<string, unknown>;
}

export async function getActiveDefinition(slug: string) {
  const { data, error } = await supabase
    .from("workflow_definitions")
    .select("*")
    .eq("slug", slug)
    .eq("active", true)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createInstance(input: CreateInstanceInput) {
  const def = await getActiveDefinition(input.definition_slug);
  if (!def) throw new Error(`No active workflow definition: ${input.definition_slug}`);

  await requireCan("create", { type: "workflow_instance", org_id: input.org_id ?? null });

  const { data, error } = await supabase
    .from("workflow_instances")
    .insert([{
      definition_id: def.id,
      target_type: input.target_type,
      target_id: input.target_id,
      org_id: input.org_id ?? null,
      current_state: input.initial_state,
      assigned_to: input.assigned_to ?? null,
      due_at: input.due_at ?? null,
      metadata: (input.metadata ?? {}) as never,
    }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function transition(
  instance_id: string,
  action: string,
  reason?: string,
  request_id?: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("workflow_transition", {
    _instance_id: instance_id,
    _action: action,
    _reason: reason ?? null,
    _request_id: request_id ?? null,
  });
  if (error) throw error;
  return data as string;
}

export async function listMyInstances(opts?: { target_type?: WorkflowContentType; state?: string }) {
  let q = supabase.from("workflow_instances").select("*").order("updated_at", { ascending: false });
  if (opts?.target_type) q = q.eq("target_type", opts.target_type);
  if (opts?.state) q = q.eq("current_state", opts.state);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function getHistory(instance_id: string) {
  const { data, error } = await supabase
    .from("workflow_transitions")
    .select("*")
    .eq("instance_id", instance_id)
    .order("occurred_at", { ascending: true });
  if (error) throw error;
  return data;
}
