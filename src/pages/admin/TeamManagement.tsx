import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { motion } from "framer-motion";
import { Users, Trash2 } from "lucide-react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/contexts/AuthContext";
import InviteMemberDialog from "@/components/InviteMemberDialog";
import { toast } from "sonner";
import PageSkeleton from "@/components/PageSkeleton";

const TeamManagement = () => {
  const { workspace, members, loading, inviteMember, updateMemberRole, removeMember } = useWorkspace();
  const { user } = useAuth();

  if (loading) return <PageSkeleton />;

  const currentMember = members.find((m) => m.user_id === user?.id);
  const isOwnerOrAdmin = currentMember?.role === "owner" || currentMember?.role === "admin";

  const handleRoleChange = async (memberId: string, newRole: string) => {
    try {
      await updateMemberRole(memberId, newRole);
      toast.success("Role updated");
    } catch (error: any) {
      toast.error(error.message || "Failed to update role");
    }
  };

  const handleRemove = async (memberId: string) => {
    try {
      await removeMember(memberId);
      toast.success("Member removed");
    } catch (error: any) {
      toast.error(error.message || "Failed to remove member");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-4xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-8 flex items-center justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold text-foreground flex items-center gap-2">
                  <Users className="h-8 w-8" />
                  Team Management
                </h1>
                <p className="text-muted-foreground mt-1">
                  {workspace?.name} · {members.length} member{members.length !== 1 ? "s" : ""}
                </p>
              </div>
              {isOwnerOrAdmin && <InviteMemberDialog onInvite={inviteMember} />}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Members</CardTitle>
                <CardDescription>Manage who has access to your workspace</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {members.map((member) => {
                    const profile = member.profiles;
                    const name = profile?.full_name || member.invited_email || "Unknown";
                    const initials = name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
                    const isCurrentUser = member.user_id === user?.id;

                    return (
                      <div
                        key={member.id}
                        className="flex items-center justify-between rounded-lg border p-4"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={profile?.avatar_url || ""} />
                            <AvatarFallback>{initials}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium text-foreground">
                              {name} {isCurrentUser && <span className="text-muted-foreground">(you)</span>}
                            </p>
                            <p className="text-sm text-muted-foreground">{profile?.email || member.invited_email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {member.status === "pending" && (
                            <Badge variant="secondary">Pending</Badge>
                          )}
                          {isOwnerOrAdmin && !isCurrentUser && member.role !== "owner" ? (
                            <>
                              <Select
                                value={member.role}
                                onValueChange={(val) => handleRoleChange(member.id, val)}
                              >
                                <SelectTrigger className="w-28">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="admin">Admin</SelectItem>
                                  <SelectItem value="member">Member</SelectItem>
                                </SelectContent>
                              </Select>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleRemove(member.id)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </>
                          ) : (
                            <Badge variant="outline" className="capitalize">{member.role}</Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default TeamManagement;
