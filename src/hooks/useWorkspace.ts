import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string | null;
  role: string;
  invited_email: string | null;
  status: string;
  created_at: string;
  profiles?: { full_name: string | null; email: string | null; avatar_url: string | null } | null;
}

export const useWorkspace = () => {
  const { user } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWorkspace = async () => {
    if (!user) return;
    setLoading(true);

    const { data: ws } = await supabase
      .from("workspaces")
      .select("*")
      .limit(1)
      .single();

    if (ws) {
      setWorkspace(ws);

      const { data: membersData } = await supabase
        .from("workspace_members")
        .select("*, profiles(full_name, email, avatar_url)")
        .eq("workspace_id", ws.id)
        .neq("status", "removed");

      setMembers((membersData as unknown as WorkspaceMember[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchWorkspace();
    // fetchWorkspace is stable within this hook and only depends on `user`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const inviteMember = async (email: string, role: string = "member") => {
    if (!workspace) throw new Error("No workspace");
    const { data, error } = await supabase.functions.invoke("workspace-invite", {
      body: {
        workspace_id: workspace.id,
        email,
        role,
        accept_url_base: window.location.origin,
      },
    });
    if (error) throw error;
    if (data && (data as any).error) throw new Error((data as any).error);
    await fetchWorkspace();
  };

  const updateMemberRole = async (memberId: string, newRole: string) => {
    const { error } = await supabase
      .from("workspace_members")
      .update({ role: newRole })
      .eq("id", memberId);
    if (error) throw error;
    await fetchWorkspace();
  };

  const removeMember = async (memberId: string) => {
    const { error } = await supabase
      .from("workspace_members")
      .update({ status: "removed" })
      .eq("id", memberId);
    if (error) throw error;
    await fetchWorkspace();
  };

  const renameWorkspace = async (name: string) => {
    if (!workspace) throw new Error("No workspace");
    const { error } = await supabase
      .from("workspaces")
      .update({ name })
      .eq("id", workspace.id);
    if (error) throw error;
    await fetchWorkspace();
  };

  return {
    workspace,
    members,
    loading,
    inviteMember,
    updateMemberRole,
    removeMember,
    renameWorkspace,
    refresh: fetchWorkspace,
  };
};
