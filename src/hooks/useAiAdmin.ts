// Admin hooks for AI models + prompts (P23).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface AiModel {
  id: string;
  slug: string;
  provider: string;
  model_id: string;
  label: string;
  description: string | null;
  input_cost_per_1k: number | null;
  output_cost_per_1k: number | null;
  context_window: number | null;
  is_active: boolean;
  is_default: boolean;
  config: Record<string, unknown>;
}

export interface AiPrompt {
  id: string;
  tool_id: string | null;
  slug: string;
  version: number;
  system_prompt: string | null;
  user_template: string;
  variables: unknown;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export function useAiModels() {
  return useQuery({
    queryKey: ["ai_models"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_models")
        .select("*")
        .order("provider", { ascending: true })
        .order("label", { ascending: true });
      if (error) throw error;
      return (data ?? []) as AiModel[];
    },
    staleTime: 30_000,
  });
}

export function useSaveAiModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: Partial<AiModel> & { id?: string }) => {
      const payload = m as never;
      if (m.id) {
        const { error } = await supabase.from("ai_models").update(payload).eq("id", m.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("ai_models").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai_models"] });
      toast.success("Model saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteAiModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_models").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai_models"] });
      toast.success("Model deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useAiPrompts() {
  return useQuery({
    queryKey: ["ai_prompts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_prompts")
        .select("*, tools(name, slug)")
        .order("slug", { ascending: true })
        .order("version", { ascending: false });
      if (error) throw error;
      return (data ?? []) as (AiPrompt & { tools?: { name: string; slug: string } | null })[];
    },
    staleTime: 30_000,
  });
}

export function useSaveAiPrompt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: Partial<AiPrompt> & { id?: string }) => {
      const payload = p as never;
      if (p.id) {
        const { error } = await supabase.from("ai_prompts").update(payload).eq("id", p.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("ai_prompts").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai_prompts"] });
      toast.success("Prompt saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteAiPrompt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_prompts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai_prompts"] });
      toast.success("Prompt deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useClonePromptVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: AiPrompt) => {
      // Compute next version for slug
      const { data: existing } = await supabase
        .from("ai_prompts")
        .select("version")
        .eq("slug", p.slug)
        .order("version", { ascending: false })
        .limit(1);
      const nextVersion = (existing?.[0]?.version ?? p.version) + 1;
      const { error } = await supabase.from("ai_prompts").insert({
        slug: p.slug,
        version: nextVersion,
        tool_id: p.tool_id,
        system_prompt: p.system_prompt,
        user_template: p.user_template,
        variables: p.variables as never,
        is_active: false,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai_prompts"] });
      toast.success("New version created (inactive)");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
