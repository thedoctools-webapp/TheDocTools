// Team & workspace settings hub. Tabs for Members, Teams, and SSO.
import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Users, Building2, Shield, Trash2, Plus, UserPlus, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useTeams, useCreateTeam, useDeleteTeam, useTeamMembers } from "@/hooks/useTeams";
import { useEntitlements } from "@/hooks/useEntitlements";
import { toast } from "sonner";

function TeamSettingsInner() {
  const { workspace, members, loading, inviteMember, updateMemberRole, removeMember, renameWorkspace } = useWorkspace();
  const { entitlements } = useEntitlements();
  const teams = useTeams(workspace?.id);
  const createTeam = useCreateTeam(workspace?.id);
  const deleteTeam = useDeleteTeam(workspace?.id);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [newTeamName, setNewTeamName] = useState("");
  const [teamOpen, setTeamOpen] = useState(false);
  const [wsName, setWsName] = useState("");

  const activeMembers = members.filter((m) => m.status !== "removed");
  const seatLimit = entitlements.teamSeats;
  const seatsUsed = activeMembers.length;
  const atSeatCap = Number.isFinite(seatLimit) && seatsUsed >= seatLimit;

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;
    if (atSeatCap) {
      toast.error(`Seat cap reached (${seatsUsed}/${seatLimit}). Upgrade to add more.`);
      return;
    }
    try {
      await inviteMember(inviteEmail.trim().toLowerCase(), inviteRole);
      setInviteEmail("");
      toast.success("Invite sent");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const handleRename = async () => {
    if (!wsName.trim()) return;
    try {
      await renameWorkspace(wsName.trim());
      toast.success("Workspace renamed");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (loading) {
    return <div className="container py-12 text-sm text-muted-foreground">Loading workspace...</div>;
  }
  if (!workspace) {
    return (
      <div className="container py-12">
        <Card>
          <CardHeader>
            <CardTitle>No workspace</CardTitle>
            <CardDescription>You are not a member of any workspace yet.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Team settings | DocTools</title>
        <meta name="description" content="Manage workspace members, teams, and single sign-on for your DocTools workspace." />
        <meta name="robots" content="noindex" />
      </Helmet>
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-5xl">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-bold">Team</h1>
              <p className="text-sm text-muted-foreground">
                {workspace.name} | {seatsUsed}
                {Number.isFinite(seatLimit) ? ` / ${seatLimit}` : ""} seat{seatsUsed === 1 ? "" : "s"} used
              </p>
            </div>
            <Badge variant="outline" className="gap-1">
              <Sparkles className="h-3 w-3" /> {entitlements.planName}
            </Badge>
          </div>

          {atSeatCap && (
            <Alert className="mb-6">
              <Sparkles className="h-4 w-4" />
              <AlertTitle>Seat cap reached</AlertTitle>
              <AlertDescription className="flex items-center justify-between gap-3">
                <span>{PAID_PLANS_VISIBLE ? `Your plan includes ${seatLimit} seats. Upgrade to add more teammates.` : `This team has reached its limit of ${seatLimit} seats.`}</span>
                {PAID_PLANS_VISIBLE && <Button asChild size="sm"><Link to="/pricing">Upgrade</Link></Button>}
              </AlertDescription>
            </Alert>
          )}

          <Tabs defaultValue="members">
            <TabsList>
              <TabsTrigger value="members"><Users className="mr-2 h-4 w-4" /> Members</TabsTrigger>
              <TabsTrigger value="teams"><Building2 className="mr-2 h-4 w-4" /> Teams</TabsTrigger>
              <TabsTrigger value="sso"><Shield className="mr-2 h-4 w-4" /> SSO</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>

            <TabsContent value="members" className="space-y-6 pt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Invite teammates</CardTitle>
                  <CardDescription>They will receive an email with an accept link.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[220px]">
                    <Label htmlFor="invite-email">Email</Label>
                    <Input id="invite-email" type="email" placeholder="teammate@company.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
                  </div>
                  <div>
                    <Label>Role</Label>
                    <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as "admin" | "member")}>
                      <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="member">Member</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={handleInvite} disabled={atSeatCap}>
                    <UserPlus className="mr-2 h-4 w-4" /> Send invite
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-lg">Members ({activeMembers.length})</CardTitle></CardHeader>
                <CardContent className="divide-y">
                  {activeMembers.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {m.profiles?.full_name || m.profiles?.email || m.invited_email || "Pending"}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {m.profiles?.email || m.invited_email} {m.status === "pending" && "| pending"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Select value={m.role} onValueChange={(v) => updateMemberRole(m.id, v)}>
                          <SelectTrigger className="w-28 h-8"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="owner">Owner</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="member">Member</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button variant="ghost" size="sm" onClick={() => { void removeMember(m.id); }}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {activeMembers.length === 0 && (
                    <p className="py-6 text-center text-sm text-muted-foreground">No members yet.</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="teams" className="space-y-6 pt-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle className="text-lg">Teams</CardTitle>
                    <CardDescription>Group members into teams for permissions and reporting.</CardDescription>
                  </div>
                  <Dialog open={teamOpen} onOpenChange={setTeamOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm"><Plus className="mr-2 h-4 w-4" /> New team</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Create team</DialogTitle>
                        <DialogDescription>Teams help organize members within the workspace.</DialogDescription>
                      </DialogHeader>
                      <div className="space-y-2">
                        <Label htmlFor="team-name">Team name</Label>
                        <Input id="team-name" value={newTeamName} onChange={(e) => setNewTeamName(e.target.value)} placeholder="Marketing" />
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setTeamOpen(false)}>Cancel</Button>
                        <Button
                          onClick={async () => {
                            if (!newTeamName.trim()) return;
                            await createTeam.mutateAsync({ name: newTeamName.trim() });
                            setNewTeamName("");
                            setTeamOpen(false);
                          }}
                          disabled={createTeam.isPending}
                        >
                          Create
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </CardHeader>
                <CardContent className="divide-y">
                  {(teams.data ?? []).map((t) => (
                    <TeamRow key={t.id} team={t} onDelete={() => deleteTeam.mutate(t.id)} />
                  ))}
                  {(teams.data ?? []).length === 0 && (
                    <p className="py-6 text-center text-sm text-muted-foreground">No teams yet. Create your first team to get started.</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="sso" className="space-y-6 pt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Single Sign-On (SAML)</CardTitle>
                  <CardDescription>Configure SAML SSO with Okta, Azure AD, Google Workspace, or any SAML 2.0 IdP.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!entitlements.sso ? (
                    <Alert>
                      <Shield className="h-4 w-4" />
                      <AlertTitle>{PAID_PLANS_VISIBLE ? "Upgrade to enable SSO" : "SSO is not available"}</AlertTitle>
                      <AlertDescription className="flex items-center justify-between gap-3">
                        <span>{PAID_PLANS_VISIBLE ? "SAML SSO is included on the Business plan and above." : "SAML SSO is not switched on for this team."}</span>
                        {PAID_PLANS_VISIBLE && <Button asChild size="sm"><Link to="/pricing">Upgrade</Link></Button>}
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        SAML SSO must be configured by a workspace admin. Contact support with your IdP metadata URL and email domains to activate SSO for your workspace.
                      </p>
                      <Button asChild variant="outline">
                        <a href="mailto:support@doctools.app?subject=SAML%20SSO%20setup">Request SSO setup</a>
                      </Button>
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="settings" className="space-y-6 pt-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Workspace name</CardTitle>
                  <CardDescription>Shown to members across the app.</CardDescription>
                </CardHeader>
                <CardContent className="flex items-end gap-3">
                  <div className="flex-1">
                    <Label htmlFor="ws-name">Name</Label>
                    <Input id="ws-name" defaultValue={workspace.name} onChange={(e) => setWsName(e.target.value)} />
                  </div>
                  <Button onClick={handleRename}>Save</Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
      <Footer />
    </div>
  );
}

function TeamRow({ team, onDelete }: { team: { id: string; name: string; slug: string; description: string | null }; onDelete: () => void }) {
  const membersQ = useTeamMembers(team.id);
  const count = membersQ.data?.length ?? 0;
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <div className="truncate font-medium">{team.name}</div>
        <div className="truncate text-xs text-muted-foreground">
          {team.description || team.slug} | {count} member{count === 1 ? "" : "s"}
        </div>
      </div>
      <Button variant="ghost" size="sm" onClick={onDelete}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function TeamSettings() {
  return (
    <ProtectedRoute>
      <TeamSettingsInner />
    </ProtectedRoute>
  );
}
