import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type OrgRole = "owner" | "admin" | "editor" | "member" | "viewer";
type TeamRole = "lead" | "member" | "guest";

async function call(resource: string, action: string, body: Record<string, unknown> = {}) {
  const { data, error } = await supabase.functions.invoke(`admin-directory?resource=${resource}&action=${action}`, {
    body,
  });
  if (error) throw new Error(error.message);
  if (data?.type && data?.status && data.status >= 400) {
    throw new Error(data.detail || data.title || "request_failed");
  }
  return data;
}

// ============ Orgs ============
export function useAdminOrgs() {
  return useQuery({
    queryKey: ["admin", "orgs"],
    queryFn: async () => (await call("orgs", "list")).items as Array<{
      id: string; slug: string; name: string; created_by: string | null;
      created_at: string; updated_at: string; deleted_at: string | null;
    }>,
  });
}

export function useAdminOrg(id: string | undefined) {
  return useQuery({
    queryKey: ["admin", "org", id],
    queryFn: async () => (await call("orgs", "get", { id })).org,
    enabled: !!id,
  });
}

export function useCreateOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; slug: string }) => (await call("orgs", "create", input)).org,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orgs"] }),
  });
}

export function useUpdateOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; name?: string }) => (await call("orgs", "update", input)).org,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["admin", "orgs"] });
      qc.invalidateQueries({ queryKey: ["admin", "org", vars.id] });
    },
  });
}

export function useDeleteOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => (await call("orgs", "delete", { id })).org,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orgs"] }),
  });
}

export function useRestoreOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => (await call("orgs", "restore", { id })).org,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "orgs"] }),
  });
}

export function useTransferOrg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { org_id: string; new_owner_user_id: string }) =>
      await call("orgs", "transfer", input),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "members", v.org_id] }),
  });
}

// ============ Members ============
export function useAdminMembers(orgId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "members", orgId],
    queryFn: async () => (await call("members", "list", { org_id: orgId })).items as Array<{
      id: string; org_id: string; user_id: string; role: OrgRole;
      invited_by: string | null; accepted_at: string | null; created_at: string;
    }>,
    enabled: !!orgId,
  });
}

export function useSetMemberRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { org_id: string; user_id: string; role: OrgRole }) =>
      await call("members", "setRole", input),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "members", v.org_id] }),
  });
}

export function useRemoveMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { org_id: string; user_id: string }) =>
      await call("members", "remove", input),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "members", v.org_id] }),
  });
}

// ============ Workspaces ============
export function useAdminWorkspaces(orgId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "workspaces", orgId],
    queryFn: async () => (await call("workspaces", "list", { org_id: orgId })).items as Array<{
      id: string; name: string; org_id: string | null; owner_id: string; created_at: string; deleted_at: string | null;
    }>,
    enabled: !!orgId,
  });
}

export function useCreateWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { org_id: string; name: string }) =>
      (await call("workspaces", "create", input)).workspace,
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "workspaces", v.org_id] }),
  });
}

export function useUpdateWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; name?: string; org_id?: string }) =>
      (await call("workspaces", "update", input)).workspace,
    onSuccess: (_d, v) => v.org_id && qc.invalidateQueries({ queryKey: ["admin", "workspaces", v.org_id] }),
  });
}

export function useDeleteWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; org_id?: string }) => await call("workspaces", "delete", { id: input.id }),
    onSuccess: (_d, v) => v.org_id && qc.invalidateQueries({ queryKey: ["admin", "workspaces", v.org_id] }),
  });
}

// ============ Teams ============
export function useAdminTeams(orgId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "teams", orgId],
    queryFn: async () => {
      const res = await call("teams", "list", { org_id: orgId });
      return res as {
        items: Array<{ id: string; org_id: string; name: string; slug: string; parent_team_id: string | null; workspace_id: string | null; description: string | null; created_at: string }>;
        members: Array<{ id: string; team_id: string; user_id: string; role: TeamRole; joined_at: string }>;
      };
    },
    enabled: !!orgId,
  });
}

export function useCreateTeam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { org_id: string; name: string; slug: string; workspace_id?: string | null; parent_team_id?: string | null; description?: string | null }) =>
      (await call("teams", "create", input)).team,
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "teams", v.org_id] }),
  });
}

export function useUpdateTeam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; org_id: string; name?: string; description?: string; parent_team_id?: string | null }) =>
      (await call("teams", "update", input)).team,
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "teams", v.org_id] }),
  });
}

export function useDeleteTeam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; org_id: string }) => await call("teams", "delete", { id: input.id }),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "teams", v.org_id] }),
  });
}

export function useAddTeamMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { team_id: string; user_id: string; role?: TeamRole; org_id: string }) =>
      await call("team_members", "add", input),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "teams", v.org_id] }),
  });
}

export function useRemoveTeamMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { team_id: string; user_id: string; org_id: string }) =>
      await call("team_members", "remove", input),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "teams", v.org_id] }),
  });
}

// ============ Departments ============
export function useAdminDepartments(orgId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "departments", orgId],
    queryFn: async () => (await call("departments", "list", { org_id: orgId })).items as Array<{
      id: string; org_id: string; name: string; code: string | null; parent_department_id: string | null;
      cost_center: string | null; business_unit: string | null; manager_user_id: string | null;
    }>,
    enabled: !!orgId,
  });
}

export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { org_id: string; name: string; code?: string | null; parent_department_id?: string | null }) =>
      (await call("departments", "create", input)).department,
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "departments", v.org_id] }),
  });
}

export function useDeleteDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; org_id: string }) => await call("departments", "delete", { id: input.id }),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "departments", v.org_id] }),
  });
}

// ============ Invitations ============
export function useAdminInvitations(orgId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "invitations", orgId],
    queryFn: async () => (await call("invitations", "list", { org_id: orgId })).items as Array<{
      id: string; org_id: string; email: string; role: OrgRole; invited_by: string | null;
      expires_at: string; accepted_at: string | null; revoked_at: string | null; created_at: string;
    }>,
    enabled: !!orgId,
  });
}

export function useCreateInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { org_id: string; emails: string[]; role?: OrgRole; workspace_id?: string | null; team_id?: string | null }) => {
      const res = await call("invitations", "create", input);
      return res as { items: unknown[]; tokens: Array<{ email: string; token: string }> };
    },
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "invitations", v.org_id] }),
  });
}

export function useResendInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; org_id: string }) => await call("invitations", "resend", { id: input.id }),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "invitations", v.org_id] }),
  });
}

export function useRevokeInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; org_id: string }) => await call("invitations", "revoke", { id: input.id }),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["admin", "invitations", v.org_id] }),
  });
}

// ============ Audit ============
export function useAdminAudit(filters: { entity_type?: string; entity_id?: string; actor_id?: string } = {}) {
  return useQuery({
    queryKey: ["admin", "audit", filters],
    queryFn: async () => (await call("audit", "list", filters)).items as Array<{
      id: string; actor_id: string | null; action: string; entity_type: string | null;
      entity_id: string | null; diff: Record<string, unknown>; ip_address: string | null; created_at: string;
    }>,
  });
}
