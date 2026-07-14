// Admin: Wave 4 hooks for tool dependencies, feature flags, pricing rules, and API endpoints.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/* ---------- Dependencies ---------- */
export interface ToolDependency {
  id: string;
  tool_id: string;
  depends_on_tool_id: string | null;
  external_name: string | null;
  kind: string;
  version_constraint: string | null;
  is_required: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useToolDependencies(toolId: string | undefined) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-dependencies", toolId],
    queryFn: async (): Promise<ToolDependency[]> => {
      const { data, error } = await supabase
        .from("tool_dependencies")
        .select("*")
        .eq("tool_id", toolId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ToolDependency[];
    },
  });
}

export function useUpsertToolDependency() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<ToolDependency> & { tool_id: string }) => {
      const { data, error } = await supabase
        .from("tool_dependencies")
        .upsert(input as never)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["tool-dependencies", v.tool_id] }),
  });
}

export function useDeleteToolDependency() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; tool_id: string }) => {
      const { error } = await supabase
        .from("tool_dependencies")
        .delete()
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["tool-dependencies", v.tool_id] }),
  });
}

/* ---------- Feature Flags ---------- */
export interface ToolFeatureFlag {
  id: string;
  tool_id: string;
  flag_key: string;
  is_enabled: boolean;
  rollout_percent: number | null;
  scope: string | null;
  conditions_jsonb: Record<string, unknown> | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useToolFeatureFlags(toolId: string | undefined) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-feature-flags", toolId],
    queryFn: async (): Promise<ToolFeatureFlag[]> => {
      const { data, error } = await supabase
        .from("tool_feature_flags")
        .select("*")
        .eq("tool_id", toolId!)
        .order("flag_key");
      if (error) throw error;
      return (data ?? []) as unknown as ToolFeatureFlag[];
    },
  });
}

export function useUpsertToolFeatureFlag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<ToolFeatureFlag> & { tool_id: string }) => {
      const { data, error } = await supabase
        .from("tool_feature_flags")
        .upsert(input as never)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["tool-feature-flags", v.tool_id] }),
  });
}

export function useDeleteToolFeatureFlag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; tool_id: string }) => {
      const { error } = await supabase
        .from("tool_feature_flags")
        .delete()
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["tool-feature-flags", v.tool_id] }),
  });
}

/* ---------- Pricing Rules ---------- */
export interface ToolPricingRule {
  id: string;
  tool_id: string;
  plan_id: string | null;
  rule_type: string;
  quota_limit: number | null;
  overage_price_cents: number | null;
  currency: string | null;
  period: string | null;
  is_active: boolean;
  conditions_jsonb: Record<string, unknown> | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useToolPricingRules(toolId: string | undefined) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-pricing-rules", toolId],
    queryFn: async (): Promise<ToolPricingRule[]> => {
      const { data, error } = await supabase
        .from("tool_pricing_rules")
        .select("*")
        .eq("tool_id", toolId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ToolPricingRule[];
    },
  });
}

export function useUpsertToolPricingRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<ToolPricingRule> & { tool_id: string }) => {
      const { data, error } = await supabase
        .from("tool_pricing_rules")
        .upsert(input as never)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["tool-pricing-rules", v.tool_id] }),
  });
}

export function useDeleteToolPricingRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; tool_id: string }) => {
      const { error } = await supabase
        .from("tool_pricing_rules")
        .delete()
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["tool-pricing-rules", v.tool_id] }),
  });
}

/* ---------- API Endpoints ---------- */
export interface ToolApiEndpoint {
  id: string;
  tool_id: string;
  name: string;
  method: string;
  path: string;
  auth_type: string | null;
  rate_limit_per_min: number | null;
  is_active: boolean;
  description: string | null;
  request_schema_jsonb: Record<string, unknown> | null;
  response_schema_jsonb: Record<string, unknown> | null;
  headers_jsonb: Record<string, unknown> | null;
  timeout_ms: number | null;
  created_at: string;
  updated_at: string;
}

export function useToolApiEndpoints(toolId: string | undefined) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-api-endpoints", toolId],
    queryFn: async (): Promise<ToolApiEndpoint[]> => {
      const { data, error } = await supabase
        .from("tool_api_endpoints")
        .select("*")
        .eq("tool_id", toolId!)
        .order("path");
      if (error) throw error;
      return (data ?? []) as unknown as ToolApiEndpoint[];
    },
  });
}

export function useUpsertToolApiEndpoint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<ToolApiEndpoint> & { tool_id: string }) => {
      const { data, error } = await supabase
        .from("tool_api_endpoints")
        .upsert(input as never)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["tool-api-endpoints", v.tool_id] }),
  });
}

export function useDeleteToolApiEndpoint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; tool_id: string }) => {
      const { error } = await supabase
        .from("tool_api_endpoints")
        .delete()
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) =>
      qc.invalidateQueries({ queryKey: ["tool-api-endpoints", v.tool_id] }),
  });
}
