// Team page: the workspace you own or belong to, its members and email invites.
// Invitations go through the workspace-invite handler (permission, repeat and
// ceiling checks, email); the page never writes a membership itself.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { PageHeading, Panel, EmptyState, prettySlug } from "./dashUi";
import KpiCard from "@/components/app/KpiCard";

/** The handler answers problems as JSON with a `detail` line; show that instead of a status code. */
async function inviteErrorMessage(error: unknown): Promise<string> {
  const response = (error as { context?: unknown })?.context;
  if (response instanceof Response) {
    try {
      const body = await response.clone().json();
      if (typeof body?.detail === "string" && body.detail) return body.detail;
    } catch {
      // fall through to the generic message
    }
  }
  return "The invitation could not be sent. Please try again.";
}

const Team = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [email, setEmail] = useState("");

  const { data: memberships = [] } = useQuery({
    queryKey: ["dash-team-memberships", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("workspace_members")
        .select("workspace_id, role, status")
        .eq("user_id", user!.id);
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  const workspaceId = memberships[0]?.workspace_id ?? null;

  const { data: workspace } = useQuery({
    queryKey: ["dash-team-workspace", workspaceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("workspaces")
        .select("id, name, owner_id")
        .eq("id", workspaceId!)
        .maybeSingle();
      return data;
    },
    enabled: !!workspaceId,
  });

  const { data: members = [], isLoading } = useQuery({
    queryKey: ["dash-team-members", workspaceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("workspace_members")
        .select("id, user_id, role, status, invited_email, created_at")
        .eq("workspace_id", workspaceId!)
        .order("created_at", { ascending: true });
      return data ?? [];
    },
    enabled: !!workspaceId,
  });

  const current = useMemo(() => members.filter((m) => m.status !== "removed"), [members]);
  const pending = current.filter((m) => m.status === "pending").length;
  const myRole = memberships[0]?.status === "active" ? memberships[0]?.role : null;
  const isOwner = !!workspace && workspace.owner_id === user?.id;
  const canInvite = isOwner || myRole === "admin";

  const invite = useMutation({
    mutationFn: async () => {
      const value = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) throw new Error("Enter a valid email address.");
      const { error } = await supabase.functions.invoke("workspace-invite", {
        body: { workspace_id: workspaceId, email: value, role: "member" },
      });
      if (error) throw new Error(await inviteErrorMessage(error));
    },
    onSuccess: () => {
      setEmail("");
      qc.invalidateQueries({ queryKey: ["dash-team-members", workspaceId] });
      toast({ title: "Invitation sent", description: "Your colleague will get an email with a link to join." });
    },
    onError: (e: Error) =>
      toast({ title: "Could not invite", description: e.message, variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("workspace_members").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dash-team-members", workspaceId] }),
    onError: (e: Error) =>
      toast({ title: "Could not remove", description: e.message, variant: "destructive" }),
  });

  if (!workspaceId) {
    return (
      <>
        <PageHeading title="Team" description="Invite colleagues and manage members." />
        <EmptyState
          title="You are not part of a workspace yet"
          hint="Ask a workspace owner to invite you by email."
        />
      </>
    );
  }

  return (
    <>
      <PageHeading
        title={workspace?.name ? `${workspace.name} | team` : "Team"}
        description="Members and invitations."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <KpiCard label="Members" value={String(current.length - pending)} icon={Users} />
        <KpiCard label="Invitations waiting" value={String(pending)} icon={Users} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Panel title="Members">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading members…</p>
          ) : current.length === 0 ? (
            <EmptyState title="No members yet" hint="Invite your first colleague on the right." />
          ) : (
            <ul className="divide-y">
              {current.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <span className="truncate font-medium text-foreground">
                      {m.invited_email || (m.user_id === user?.id ? "You" : "Member")}
                    </span>
                    <p className="text-xs text-muted-foreground">
                      {prettySlug(m.role ?? "member")} · {prettySlug(m.status ?? "active")}
                    </p>
                  </div>
                  {m.status === "pending" && <Badge variant="outline">Invite pending</Badge>}
                  {isOwner && m.role !== "owner" && m.user_id !== user?.id && (

                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={m.status === "pending" ? "Withdraw invitation" : "Remove member"}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(m.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Invite a colleague">
          {canInvite ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                invite.mutate();
              }}
            >
              <label className="text-xs font-medium text-muted-foreground" htmlFor="invite-email">
                Work email
              </label>
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@company.com"
                className="mt-1"
              />
              <Button type="submit" className="mt-3 w-full" disabled={invite.isPending}>
                <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" /> Send invite
              </Button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">
              Only the workspace owner or an admin can invite people.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
};

export default Team;
