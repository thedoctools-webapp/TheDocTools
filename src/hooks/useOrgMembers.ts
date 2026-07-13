// Wave 6 | Org membership management for owners
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { OrgRole } from "@/lib/authz/can";

export interface OrgMemberRow {
  id: string;
  org_id: string;
  user_id: string;
  role: OrgRole;
  accepted_at: string | null;
  created_at: string;
  invited_by: string | null;
  profile: { email: string | null; full_name: string | null; avatar_url: string | null } | null;
}

export function useOrg(orgId: string | undefined) {
  return useQuery({
    queryKey: ["org", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await supabase.from("orgs").select("*").eq("id", orgId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useOrgMembers(orgId: string | undefined) {
  return useQuery({
    queryKey: ["org-members", orgId],
    enabled: !!orgId,
    queryFn: async (): Promise<OrgMemberRow[]> => {
      const { data, error } = await supabase
        .from("org_memberships")
        .select("id, org_id, user_id, role, accepted_at, created_at, invited_by")
        .eq("org_id", orgId!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      const rows = data ?? [];
      const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
      if (userIds.length === 0) return rows.map((r) => ({ ...r, profile: null })) as OrgMemberRow[];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, email, full_name, avatar_url")
        .in("id", userIds);
      const map = new Map((profiles ?? []).map((p) => [p.id, p]));
      return rows.map((r) => ({
        ...r,
        profile: map.get(r.user_id) ?? null,
      })) as OrgMemberRow[];
    },
  });
}

export function useUpdateMemberRole(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ membershipId, role }: { membershipId: string; role: OrgRole }) => {
      const { error } = await supabase.from("org_memberships").update({ role }).eq("id", membershipId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org-members", orgId] }),
  });
}

export function useRemoveMember(orgId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (membershipId: string) => {
      const { error } = await supabase.from("org_memberships").delete().eq("id", membershipId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org-members", orgId] }),
  });
}
