import { useParams, Link } from "react-router-dom";
import { Building2, Users, Layers, Network, Mail } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminOrg, useAdminMembers, useAdminWorkspaces, useAdminTeams, useAdminInvitations } from "@/hooks/admin/useAdminDirectory";

export default function OrgOverview() {
  const { orgId } = useParams<{ orgId: string }>();
  const { data: org } = useAdminOrg(orgId);
  const { data: members } = useAdminMembers(orgId);
  const { data: workspaces } = useAdminWorkspaces(orgId);
  const { data: teams } = useAdminTeams(orgId);
  const { data: invitations } = useAdminInvitations(orgId);

  if (!org) return <p className="text-muted-foreground">Loading organization...</p>;

  const pendingInvites = invitations?.filter((i) => !i.accepted_at && !i.revoked_at).length ?? 0;

  return (
    <div className="space-y-6">
      <header>
        <div className="flex items-center gap-3">
          <Building2 className="h-6 w-6 text-muted-foreground" />
          <h2 className="text-2xl font-semibold">{org.name}</h2>
        </div>
        <p className="text-sm text-muted-foreground">Slug: {org.slug}</p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to={`/admin/directory/orgs/${orgId}/members`}>
          <Card className="hover:border-primary transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" /> Members</CardTitle>
            </CardHeader>
            <CardContent><p className="text-3xl font-semibold">{members?.length ?? 0}</p></CardContent>
          </Card>
        </Link>
        <Link to={`/admin/directory/orgs/${orgId}/workspaces`}>
          <Card className="hover:border-primary transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base"><Layers className="h-4 w-4" /> Workspaces</CardTitle>
            </CardHeader>
            <CardContent><p className="text-3xl font-semibold">{workspaces?.length ?? 0}</p></CardContent>
          </Card>
        </Link>
        <Link to={`/admin/directory/orgs/${orgId}/teams`}>
          <Card className="hover:border-primary transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base"><Network className="h-4 w-4" /> Teams</CardTitle>
            </CardHeader>
            <CardContent><p className="text-3xl font-semibold">{teams?.items.length ?? 0}</p></CardContent>
          </Card>
        </Link>
        <Link to={`/admin/directory/orgs/${orgId}/invitations`}>
          <Card className="hover:border-primary transition-colors">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base"><Mail className="h-4 w-4" /> Pending invites</CardTitle>
              <CardDescription>{invitations?.length ?? 0} total</CardDescription>
            </CardHeader>
            <CardContent><p className="text-3xl font-semibold">{pendingInvites}</p></CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
