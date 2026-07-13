import { useParams } from "react-router-dom";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserX } from "lucide-react";
import { useAdminMembers, useSetMemberRole, useRemoveMember } from "@/hooks/admin/useAdminDirectory";
import { toast } from "@/hooks/use-toast";

const ROLES = ["owner", "admin", "editor", "member", "viewer"] as const;

export default function MembersPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { data: members, isLoading } = useAdminMembers(orgId);
  const setRole = useSetMemberRole();
  const remove = useRemoveMember();

  const onRoleChange = async (user_id: string, role: (typeof ROLES)[number]) => {
    if (!orgId) return;
    try {
      await setRole.mutateAsync({ org_id: orgId, user_id, role });
      toast({ title: "Role updated" });
    } catch (err) {
      toast({ title: "Update failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  const onRemove = async (user_id: string) => {
    if (!orgId) return;
    try {
      await remove.mutateAsync({ org_id: orgId, user_id });
      toast({ title: "Member removed" });
    } catch (err) {
      toast({ title: "Remove failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold">Members</h2>
        <p className="text-sm text-muted-foreground">People with a role in this organization.</p>
      </header>

      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User ID</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>}
            {!isLoading && (!members || members.length === 0) && (
              <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No members yet.</TableCell></TableRow>
            )}
            {members?.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-mono text-xs">{m.user_id}</TableCell>
                <TableCell>
                  <Select value={m.role} onValueChange={(v) => onRoleChange(m.user_id, v as (typeof ROLES)[number])}>
                    <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {m.accepted_at ? new Date(m.accepted_at).toLocaleDateString() : <Badge variant="outline">Pending</Badge>}
                </TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" onClick={() => onRemove(m.user_id)}>
                    <UserX className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
