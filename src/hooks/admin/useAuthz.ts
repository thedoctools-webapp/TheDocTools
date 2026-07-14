// Wave 3 | Admin authorization management hooks
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { authzCheck, clearAuthzCache } from "@/lib/authz/authzClient";

export function useAuthzPermissions() {
  return useQuery({
    queryKey: ["authz", "permissions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("authz_permissions")
        .select("id, key, resource, action, description, is_dangerous")
        .order("resource", { ascending: true })
        .order("action", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAuthzRoles() {
  return useQuery({
    queryKey: ["authz", "roles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("authz_roles")
        .select("id, key, name, description, is_system, scope_type, created_at")
        .order("name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAuthzRolePermissions(roleId: string | null) {
  return useQuery({
    queryKey: ["authz", "role-permissions", roleId],
    enabled: !!roleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("authz_role_permissions")
        .select("permission_id, condition, authz_permissions:permission_id (key, resource, action, description)")
        .eq("role_id", roleId!);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAuthzBindings(orgId?: string | null) {
  return useQuery({
    queryKey: ["authz", "bindings", orgId ?? "global"],
    queryFn: async () => {
      let q = supabase
        .from("authz_role_bindings")
        .select("id, principal_id, role_id, scope_type, scope_id, org_id, valid_until, revoked_at, created_at, justification, authz_roles:role_id (key, name)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (orgId) q = q.eq("org_id", orgId);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAssignRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      principal: string;
      roleId: string;
      orgId?: string;
      scopeType?: "global" | "org" | "workspace" | "team" | "resource";
      scopeId?: string;
      validUntil?: string;
      justification?: string;
    }) => {
      const { data, error } = await supabase.rpc("authz_assign_role", {
        _principal: args.principal,
        _role_id: args.roleId,
        _org_id: args.orgId,
        _scope_type: args.scopeType,
        _scope_id: args.scopeId,
        _valid_until: args.validUntil,
        _justification: args.justification,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      clearAuthzCache();
      qc.invalidateQueries({ queryKey: ["authz", "bindings"] });
    },
  });
}

export function useRevokeRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (bindingId: string) => {
      const { data, error } = await supabase.rpc("authz_revoke_role", { _binding_id: bindingId });
      if (error) throw error;
      return data as boolean;
    },
    onSuccess: () => {
      clearAuthzCache();
      qc.invalidateQueries({ queryKey: ["authz", "bindings"] });
    },
  });
}

export function useAuthzSimulate() {
  return useMutation({
    mutationFn: async (args: { permission: string; resource?: Record<string, unknown>; orgId?: string }) => {
      const decision = await authzCheck(
        { permission: args.permission, resource: args.resource },
        args.orgId ?? null,
      );
      return decision;
    },
  });
}

// Wave 6 | Observability hooks
export function useAuthzMetricsSummary() {
  return useQuery({
    queryKey: ["authz", "metrics", "summary"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("authz_metrics_summary");
      if (error) throw error;
      return data as {
        window_24h: { total: number; permit: number; deny: number; avg_latency_ms: number };
        window_7d: { total: number; permit: number; deny: number; avg_latency_ms: number };
        cache_entries: number;
        active_bindings: number;
        active_break_glass: number;
        policies_enabled: number;
      };
    },
    refetchInterval: 30_000,
  });
}

export function useAuthzTopDenies(limit = 10) {
  return useQuery({
    queryKey: ["authz", "metrics", "top-denies", limit],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("authz_metrics_top_denies", { _limit: limit });
      if (error) throw error;
      return (data ?? []) as Array<{ permission: string; deny_count: number; last_seen: string }>;
    },
  });
}

export function useAuthzTopActors(limit = 10) {
  return useQuery({
    queryKey: ["authz", "metrics", "top-actors", limit],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("authz_metrics_top_actors", { _limit: limit });
      if (error) throw error;
      return (data ?? []) as Array<{ actor_id: string; decisions: number; denies: number }>;
    },
  });
}

export function useAuthzDailyTimeseries(days = 14) {
  return useQuery({
    queryKey: ["authz", "metrics", "timeseries", days],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("authz_metrics_daily_timeseries", { _days: days });
      if (error) throw error;
      return (data ?? []) as Array<{ day: string; permits: number; denies: number }>;
    },
  });
}

export function useAuthzActiveBreakGlass() {
  return useQuery({
    queryKey: ["authz", "metrics", "break-glass"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("authz_active_break_glass");
      if (error) throw error;
      return (data ?? []) as Array<{
        id: string;
        user_id: string;
        granted_by: string | null;
        reason: string | null;
        scope_type: string | null;
        scope_id: string | null;
        expires_at: string | null;
        created_at: string;
      }>;
    },
    refetchInterval: 30_000,
  });
}

