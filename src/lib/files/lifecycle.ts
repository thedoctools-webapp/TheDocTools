// Wave 9: Lifecycle rules SDK. Admin-only writes are enforced by RLS on
// file_lifecycle_rules; reads are gated by policy for the current user.
import { supabase } from "@/integrations/supabase/client";

export type LifecycleScope = "user-files" | "tool-outputs" | "temp-uploads" | "all";
export type LifecycleAction = "archive" | "soft_delete" | "hard_delete";

export interface FileLifecycleRule {
  id: string;
  name: string;
  scope: LifecycleScope;
  match: Record<string, unknown> | null;
  action: LifecycleAction;
  after_days: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LifecycleRuleInput {
  id?: string;
  name: string;
  scope: LifecycleScope;
  match?: Record<string, unknown> | null;
  action: LifecycleAction;
  after_days: number;
  is_active?: boolean;
}

export async function listLifecycleRules(): Promise<FileLifecycleRule[]> {
  const { data, error } = await supabase
    .from("file_lifecycle_rules")
    .select("id, name, scope, match, action, after_days, is_active, created_at, updated_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as FileLifecycleRule[];
}

export async function upsertLifecycleRule(input: LifecycleRuleInput): Promise<FileLifecycleRule> {
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    name: input.name.trim(),
    scope: input.scope,
    match: (input.match ?? {}) as never,
    action: input.action,
    after_days: Math.max(1, Math.floor(input.after_days)),
    is_active: input.is_active ?? true,
  };
  if (!payload.name) throw new Error("name_required");
  const { data, error } = await supabase
    .from("file_lifecycle_rules")
    .upsert([payload])
    .select("id, name, scope, match, action, after_days, is_active, created_at, updated_at")
    .single();
  if (error) throw error;
  return data as unknown as FileLifecycleRule;
}

export async function setLifecycleRuleActive(id: string, active: boolean): Promise<void> {
  const { error } = await supabase.from("file_lifecycle_rules").update({ is_active: active }).eq("id", id);
  if (error) throw error;
}

export async function deleteLifecycleRule(id: string): Promise<void> {
  const { error } = await supabase.from("file_lifecycle_rules").delete().eq("id", id);
  if (error) throw error;
}

export async function runLifecycleTick(): Promise<{ processed: number }> {
  const { data, error } = await supabase.functions.invoke("file-lifecycle-tick", { body: {} });
  if (error) throw new Error(error.message);
  return (data ?? { processed: 0 }) as { processed: number };
}
