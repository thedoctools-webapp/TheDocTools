// Wave 6 | Org owner membership management surface
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useOrg, useOrgMembers, useUpdateMemberRole, useRemoveMember } from "@/hooks/useOrgMembers";
import { loadActor, can, type Actor, type OrgRole } from "@/lib/authz/can";
import { Loader2, ShieldAlert } from "lucide-react";

const ROLE_OPTIONS: OrgRole[] = ["owner", "editor", "viewer"];

export default function OrgMembers() {
  const { orgId } = useParams<{ orgId: string }>();
  const [actor, setActor] = useState<Actor | null>(null);
  const { data: org, isLoading: orgLoading } = useOrg(orgId);
  const { data: members = [], isLoading: membersLoading } = useOrgMembers(orgId);
  const updateRole = useUpdateMemberRole(orgId);
  const removeMember = useRemoveMember(orgId);

  useEffect(() => {
    loadActor().then(setActor);
  }, []);

  if (!orgId) return <div className="p-8">Missing org id.</div>;
  if (orgLoading || !actor) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const canManage = can(actor, "edit", { type: "org_membership", org_id: orgId });

  if (!canManage) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-destructive" />
            <CardTitle>Access denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Only organization owners can manage members. Contact an owner if you need access.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">
          <Link to="/dashboard" className="hover:underline">Dashboard</Link> | Org members
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">{org?.name ?? "Organization"} members</h1>
        <p className="text-sm text-muted-foreground">
          Manage roles and access. Owners can promote, demote, or remove members.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {membersLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : members.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No members yet.</p>
          ) : (
            members.map((m) => {
              const isSelf = m.user_id === actor.user_id;
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border/60 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {m.profile?.full_name || m.profile?.email || m.user_id.slice(0, 8)}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {m.profile?.email ?? "|"} | joined{" "}
                      {m.accepted_at ? new Date(m.accepted_at).toLocaleDateString() : "pending"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!m.accepted_at && <Badge variant="outline">Pending</Badge>}
                    <Select
                      value={m.role}
                      onValueChange={(role) =>
                        updateRole.mutate(
                          { membershipId: m.id, role: role as OrgRole },
                          {
                            onSuccess: () => toast.success(`Role updated to ${role}`),
                            onError: (e: any) => toast.error(e.message ?? "Update failed"),
                          },
                        )
                      }
                      disabled={isSelf || updateRole.isPending}
                    >
                      <SelectTrigger className="h-8 w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLE_OPTIONS.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isSelf || removeMember.isPending}
                      onClick={() => {
                        if (!confirm("Remove this member?")) return;
                        removeMember.mutate(m.id, {
                          onSuccess: () => toast.success("Member removed"),
                          onError: (e: any) => toast.error(e.message ?? "Remove failed"),
                        });
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
