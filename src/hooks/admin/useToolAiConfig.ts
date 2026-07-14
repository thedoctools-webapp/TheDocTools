// Admin: Wave 5 hooks for tool AI configuration, health checks, and execution metrics.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Json = Database["public"]["Tables"]["tool_ai_configs"]["Row"]["routing"];

/* ---------- AI Configs ---------- */
export interface ToolAiConfig {
  id: string;
  tool_id: string;
  provider: string;
  model_id: string | null;
  prompt_id: string | null;
  prompt_version_id: string | null;
  temperature: number | null;
  max_tokens: number | null;
  credits_per_run: number;
  moderation_enabled: boolean;
  is_active: boolean;
  routing: Json;
  safety: Json;
  created_at: string;
  updated_at: string;
}

export function useToolAiConfigs(toolId: string | undefined) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-ai-configs", toolId],
    queryFn: async (): Promise<ToolAiConfig[]> => {
      const { data, error } = await supabase
        .from("tool_ai_configs")
        .select("*")
        .eq("tool_id", toolId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ToolAiConfig[];
    },
  });
}

export function useUpsertToolAiConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<ToolAiConfig> & { tool_id: string }) => {
      const payload = { ...input } as Database["public"]["Tables"]["tool_ai_configs"]["Insert"];
      const { data, error } = await supabase
        .from("tool_ai_configs")
        .upsert(payload, { onConflict: "id" })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["tool-ai-configs", vars.tool_id] });
    },
  });
}

export function useDeleteToolAiConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, tool_id }: { id: string; tool_id: string }) => {
      const { error } = await supabase.from("tool_ai_configs").delete().eq("id", id);
      if (error) throw error;
      return { id, tool_id };
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["tool-ai-configs", res.tool_id] });
    },
  });
}

/* ---------- Health ---------- */
export interface ToolHealthCheck {
  id: string;
  tool_id: string;
  status: string;
  latency_ms: number | null;
  error_rate: number;
  consecutive_failures: number;
  last_checked_at: string | null;
  details: Json;
  updated_at: string;
}

export function useToolHealth(toolId?: string) {
  return useQuery({
    queryKey: ["tool-health", toolId ?? "all"],
    refetchInterval: 30_000,
    queryFn: async (): Promise<ToolHealthCheck[]> => {
      let q = supabase.from("tool_health_checks").select("*").order("updated_at", { ascending: false });
      if (toolId) q = q.eq("tool_id", toolId);
      const { data, error } = await q.limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as ToolHealthCheck[];
    },
  });
}

/* ---------- Metrics ---------- */
export interface ToolMetricDaily {
  id: string;
  tool_id: string;
  day: string;
  executions: number;
  successes: number;
  failures: number;
  unique_users: number;
  credits_consumed: number;
  revenue_cents: number;
  ai_tokens_in: number;
  ai_tokens_out: number;
  p50_latency_ms: number | null;
  p95_latency_ms: number | null;
  p99_latency_ms: number | null;
}

export function useToolMetricsDaily(toolId: string | undefined, days = 30) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-metrics-daily", toolId, days],
    queryFn: async (): Promise<ToolMetricDaily[]> => {
      const since = new Date();
      since.setDate(since.getDate() - days);
      const { data, error } = await supabase
        .from("tool_execution_metrics_daily")
        .select("*")
        .eq("tool_id", toolId!)
        .gte("day", since.toISOString().slice(0, 10))
        .order("day", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as ToolMetricDaily[];
    },
  });
}
