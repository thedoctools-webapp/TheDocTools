// Teams CRUD scoped to the active workspace.
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Team {
  id: string;
  workspace_id: string | null;
  org_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  parent_team_id: string | null;
  created_at: string;
}

export interface TeamMemberRow {
  id: string;
  team_id: string;
  user_id: string;
  role: string;
  joined_at: string;
  profile?: { email: string | null; full_name: string | null; avatar_url: string | null } | null;
}

export function useTeams(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ["teams", workspaceId],
    enabled: !!workspaceId,
    queryFn: async (): Promise<Team[]> => {
      const { data, error } = await supabase
        .from("teams")
        .select("*")
        .eq("workspace_id", workspaceId!)
        .is("deleted_at", null)
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as Team[];
    },
  });
}

export function useTeamMembers(teamId: string | undefined) {
  return useQuery({
    queryKey: ["team-members", teamId],
    enabled: !!teamId,
    queryFn: async (): Promise<TeamMemberRow[]> => {
      const { data, error } = await supabase
        .from("team_members")
        .select("*")
        .eq("team_id", teamId!);
      if (error) throw error;
      const rows = (data ?? []) as TeamMemberRow[];
      const ids = Array.from(new Set(rows.map((r) => r.user_id).filter(Boolean)));
      if (!ids.length) return rows;
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, email, full_name, avatar_url")
        .in("id", ids);
      const map = new Map((profiles ?? []).map((p) => [p.id, p]));
      return rows.map((r) => ({ ...r, profile: map.get(r.user_id) ?? null }));
    },
  });
}

export function useCreateTeam(workspaceId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, description }: { name: string; description?: string }) => {
      if (!workspaceId) throw new Error("No workspace");
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || `team-${Date.now()}`;
      const { data, error } = await supabase
        .from("teams")
        .insert({ workspace_id: workspaceId, name, slug, description: description ?? null } as never)
        .select()
        .single();
      if (error) throw error;
      return data as Team;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teams", workspaceId] });
      toast.success("Team created");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTeam(workspaceId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (teamId: string) => {
      const { error } = await supabase
        .from("teams")
        .update({ deleted_at: new Date().toISOString() } as never)
        .eq("id", teamId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teams", workspaceId] });
      toast.success("Team deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useAddTeamMember(teamId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role = "member" }: { userId: string; role?: string }) => {
      if (!teamId) throw new Error("No team");
      const { error } = await supabase
        .from("team_members")
        .insert({ team_id: teamId, user_id: userId, role } as never);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["team-members", teamId] });
      toast.success("Member added");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRemoveTeamMember(teamId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase.from("team_members").delete().eq("id", memberId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["team-members", teamId] });
      toast.success("Member removed");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
