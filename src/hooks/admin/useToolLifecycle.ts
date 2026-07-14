import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type LifecycleState =
  | "draft"
  | "internal"
  | "beta"
  | "public"
  | "deprecated"
  | "archived";

export interface ToolLifecycleEvent {
  id: string;
  tool_id: string;
  from_state: string | null;
  to_state: string;
  actor_id: string | null;
  reason: string | null;
  created_at: string;
}

/** List lifecycle events for a tool (audit trail). */
export function useToolLifecycleEvents(toolId: string | undefined) {
  return useQuery({
    queryKey: ["tool-lifecycle-events", toolId],
    enabled: !!toolId,
    queryFn: async (): Promise<ToolLifecycleEvent[]> => {
      const { data, error } = await supabase
        .from("tool_lifecycle_events")
        .select("*")
        .eq("tool_id", toolId!)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as ToolLifecycleEvent[];
    },
  });
}

/** Transition a tool to a new lifecycle state via the edge function. */
export function useTransitionToolLifecycle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      tool_id: string;
      to_state: LifecycleState;
      reason?: string;
    }) => {
      const { data, error } = await supabase.functions.invoke(
        "tool-lifecycle",
        { body: input },
      );
      if (error) throw error;
      if ((data as { error?: string })?.error) {
        throw new Error((data as { error: string }).error);
      }
      return data;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["tool-lifecycle-events", vars.tool_id] });
      qc.invalidateQueries({ queryKey: ["tools"] });
      qc.invalidateQueries({ queryKey: ["admin-tools"] });
    },
  });
}

/** List tool dependencies. */
export function useToolDependencies(toolId: string | undefined) {
  return useQuery({
    queryKey: ["tool-dependencies", toolId],
    enabled: !!toolId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tool_dependencies")
        .select("*")
        .eq("tool_id", toolId!);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Recent health checks for a tool. */
export function useToolHealthChecks(toolId: string | undefined, limit = 20) {
  return useQuery({
    queryKey: ["tool-health-checks", toolId, limit],
    enabled: !!toolId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tool_health_checks")
        .select("*")
        .eq("tool_id", toolId!)
        .order("checked_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}
