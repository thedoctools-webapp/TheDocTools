// Real team seats page: the workspaces you own or belong to, their members,
// seat use against the subscription, and email invites.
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

  const { data: subscription } = useQuery({
    queryKey: ["dash-team-subscription", workspaceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("seats, status, current_period_end, plan_id")
        .eq("workspace_id", workspaceId!)
        .maybeSingle();
      return data;
    },
    enabled: !!workspaceId,
  });

  const seats = subscription?.seats ?? 1;
  const used = useMemo(() => members.filter((m) => m.status !== "revoked").length, [members]);
  const isOwner = !!workspace && workspace.owner_id === user?.id;

  const invite = useMutation({
    mutationFn: async () => {
      const value = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) throw new Error("Enter a valid email address.");
      if (used >= seats) throw new Error("All seats on your plan are in use.");
      const { error } = await supabase.from("workspace_members").insert({
        workspace_id: workspaceId,
        invited_email: value,
        role: "member",
        status: "invited",
        invited_by: user!.id,
        invite_token: crypto.randomUUID(),
        invite_expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setEmail("");
      qc.invalidateQueries({ queryKey: ["dash-team-members", workspaceId] });
      toast({ title: "Invite created", description: "Share the workspace link with your colleague." });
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
  });

  if (!workspaceId) {
    return (
      <>
        <PageHeading title="Team seats" description="Invite colleagues and manage seat use." />
        <EmptyState
          title="You are not part of a workspace yet"
          hint="A team plan creates a workspace you can invite people into."
        />
      </>
    );
  }

  return (
    <>
      <PageHeading
        title={workspace?.name ? `${workspace.name} | team` : "Team seats"}
        description="Members, invites and seat use on your plan."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <KpiCard label="Seats in use" value={`${used} / ${seats}`} icon={Users} />
        <KpiCard label="Plan status" value={prettySlug(subscription?.status ?? "free")} icon={Users} />
        <KpiCard
          label="Renews"
          value={
            subscription?.current_period_end
              ? new Date(subscription.current_period_end).toLocaleDateString()
              : "-"
          }
          icon={Users}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Panel title="Members">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading members…</p>
          ) : members.length === 0 ? (
            <EmptyState title="No members yet" hint="Invite your first colleague on the right." />
          ) : (
            <ul className="divide-y">
              {members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <span className="truncate font-medium text-foreground">
                      {m.invited_email || (m.user_id === user?.id ? "You" : "Member")}
                    </span>
                    <p className="text-xs text-muted-foreground">
                      {prettySlug(m.role ?? "member")} · {prettySlug(m.status ?? "active")}
                    </p>
                  </div>
                  {m.status === "invited" && <Badge variant="outline">Invite pending</Badge>}
                  {isOwner && m.user_id !== user?.id && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Remove member"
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
          <Button
            className="mt-3 w-full"
            onClick={() => invite.mutate()}
            disabled={invite.isPending || used >= seats}
          >
            <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" /> Send invite
          </Button>
          {used >= seats && (
            <p className="mt-3 text-xs text-muted-foreground">
              Every seat on your plan is in use. Add seats to invite more people.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
};

export default Team;
