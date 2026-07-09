// Hook for CRUD over pipelines + steps.
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface PipelineStep {
  id: string;
  pipeline_id: string;
  position: number;
  tool_slug: string;
  config: Record<string, unknown>;
}

export interface Pipeline {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  is_public: boolean;
  tags: string[];
  run_count: number;
  created_at: string;
  updated_at: string;
  steps?: PipelineStep[];
}

export function usePipelines() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["pipelines", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("pipelines")
        .select("*")
        .eq("owner_id", user!.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Pipeline[];
    },
  });
}

export function usePipeline(id: string | undefined) {
  return useQuery({
    queryKey: ["pipeline", id],
    enabled: !!id,
    queryFn: async () => {
      const [{ data: p, error: pErr }, { data: steps, error: sErr }] = await Promise.all([
        (supabase as any).from("pipelines").select("*").eq("id", id).maybeSingle(),
        (supabase as any).from("pipeline_steps").select("*").eq("pipeline_id", id).order("position"),
      ]);
      if (pErr) throw pErr;
      if (sErr) throw sErr;
      if (!p) return null;
      return { ...(p as Pipeline), steps: (steps ?? []) as PipelineStep[] };
    },
  });
}

export function useCreatePipeline() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; description?: string; tool_slugs: string[] }) => {
      const { data: p, error } = await (supabase as any)
        .from("pipelines")
        .insert({ owner_id: user!.id, name: input.name, description: input.description ?? null })
        .select("*")
        .single();
      if (error) throw error;
      if (input.tool_slugs.length) {
        const rows = input.tool_slugs.map((slug, i) => ({
          pipeline_id: p.id,
          position: i,
          tool_slug: slug,
        }));
        const { error: e2 } = await (supabase as any).from("pipeline_steps").insert(rows);
        if (e2) throw e2;
      }
      return p as Pipeline;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipelines"] }),
  });
}

export function useDeletePipeline() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("pipelines").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pipelines"] }),
  });
}

export function useUpdatePipelineSteps() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ pipelineId, tool_slugs }: { pipelineId: string; tool_slugs: string[] }) => {
      await (supabase as any).from("pipeline_steps").delete().eq("pipeline_id", pipelineId);
      if (tool_slugs.length) {
        const rows = tool_slugs.map((slug, i) => ({ pipeline_id: pipelineId, position: i, tool_slug: slug }));
        const { error } = await (supabase as any).from("pipeline_steps").insert(rows);
        if (error) throw error;
      }
      await (supabase as any).from("pipelines").update({ updated_at: new Date().toISOString() }).eq("id", pipelineId);
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["pipeline", v.pipelineId] });
      qc.invalidateQueries({ queryKey: ["pipelines"] });
    },
  });
}
