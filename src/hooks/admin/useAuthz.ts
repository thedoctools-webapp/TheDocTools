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

// Wave 7 | Policies management
export type AuthzPolicyRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  effect: "allow" | "deny";
  priority: number;
  scope_type: "global" | "org" | "workspace" | "team" | "resource";
  org_id: string | null;
  subject_match: Record<string, unknown>;
  resource_match: Record<string, unknown>;
  action_match: Record<string, unknown>;
  condition: Record<string, unknown> | null;
  enabled: boolean;
  version: number;
  valid_from: string | null;
  valid_until: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export function useAuthzPolicies() {
  return useQuery({
    queryKey: ["authz", "policies"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("authz_policies")
        .select("*")
        .is("deleted_at", null)
        .order("priority", { ascending: false })
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as AuthzPolicyRow[];
    },
  });
}

export function useUpsertPolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<AuthzPolicyRow> & { key: string; name: string; effect: "allow" | "deny" }) => {
      const payload: any = {
        key: input.key,
        name: input.name,
        description: input.description ?? null,
        effect: input.effect,
        priority: input.priority ?? 100,
        scope_type: input.scope_type ?? "global",
        org_id: input.org_id ?? null,
        subject_match: input.subject_match ?? {},
        resource_match: input.resource_match ?? {},
        action_match: input.action_match ?? {},
        condition: input.condition ?? null,
        enabled: input.enabled ?? true,
      };
      const q = input.id
        ? supabase.from("authz_policies").update(payload).eq("id", input.id).select().single()
        : supabase.from("authz_policies").insert(payload).select().single();
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      clearAuthzCache();
      qc.invalidateQueries({ queryKey: ["authz", "policies"] });
    },
  });
}

export function useTogglePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id: string; enabled: boolean }) => {
      const { error } = await supabase.from("authz_policies").update({ enabled: args.enabled }).eq("id", args.id);
      if (error) throw error;
    },
    onSuccess: () => {
      clearAuthzCache();
      qc.invalidateQueries({ queryKey: ["authz", "policies"] });
    },
  });
}

export function useDeletePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("authz_policies")
        .update({ deleted_at: new Date().toISOString(), enabled: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      clearAuthzCache();
      qc.invalidateQueries({ queryKey: ["authz", "policies"] });
    },
  });
}

// Wave 7 | Break-glass workflow
export type BreakGlassRow = {
  id: string;
  requestor_id: string;
  approver_id: string | null;
  org_id: string | null;
  scope_type: string;
  scope_id: string | null;
  permissions: string[];
  justification: string;
  status: "requested" | "approved" | "active" | "expired" | "revoked" | "denied";
  requested_at: string;
  approved_at: string | null;
  activated_at: string | null;
  expires_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
};

export function useBreakGlassRequests() {
  return useQuery({
    queryKey: ["authz", "break-glass", "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("authz_break_glass")
        .select("*")
        .order("requested_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as BreakGlassRow[];
    },
    refetchInterval: 30_000,
  });
}

export function useRequestBreakGlass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      permissions: string[];
      justification: string;
      expiresAt: string;
      orgId?: string;
      scopeType?: "global" | "org" | "workspace" | "team" | "resource";
      scopeId?: string;
    }) => {
      const { data: sess } = await supabase.auth.getUser();
      const uid = sess.user?.id;
      if (!uid) throw new Error("Not authenticated");
      const { data, error } = await supabase
        .from("authz_break_glass")
        .insert({
          requestor_id: uid,
          permissions: args.permissions,
          justification: args.justification,
          expires_at: args.expiresAt,
          org_id: args.orgId ?? null,
          scope_type: args.scopeType ?? "global",
          scope_id: args.scopeId ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["authz", "break-glass"] }),
  });
}

export function useApproveBreakGlass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: sess } = await supabase.auth.getUser();
      const now = new Date().toISOString();
      const { error } = await supabase
        .from("authz_break_glass")
        .update({ status: "active", approver_id: sess.user?.id ?? null, approved_at: now, activated_at: now })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      clearAuthzCache();
      qc.invalidateQueries({ queryKey: ["authz"] });
    },
  });
}

export function useDenyBreakGlass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: sess } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("authz_break_glass")
        .update({ status: "denied", approver_id: sess.user?.id ?? null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["authz", "break-glass"] }),
  });
}

export function useRevokeBreakGlass() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: sess } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("authz_break_glass")
        .update({ status: "revoked", revoked_at: new Date().toISOString(), revoked_by: sess.user?.id ?? null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      clearAuthzCache();
      qc.invalidateQueries({ queryKey: ["authz"] });
    },
  });
}

