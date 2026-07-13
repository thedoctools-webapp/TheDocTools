import { useParams } from "react-router-dom";
import { useState } from "react";
import { Plus, RotateCw, X, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useAdminInvitations, useCreateInvitation, useResendInvitation, useRevokeInvitation } from "@/hooks/admin/useAdminDirectory";
import { toast } from "@/hooks/use-toast";

const ROLES = ["admin", "editor", "member", "viewer"] as const;

export default function InvitationsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { data: invitations, isLoading } = useAdminInvitations(orgId);
  const create = useCreateInvitation();
  const resend = useResendInvitation();
  const revoke = useRevokeInvitation();

  const [open, setOpen] = useState(false);
  const [emails, setEmails] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("member");
  const [issuedLinks, setIssuedLinks] = useState<Array<{ email: string; url: string }>>([]);

  const submit = async () => {
    if (!orgId) return;
    const list = emails.split(/[\s,]+/).map((e) => e.trim()).filter(Boolean);
    if (list.length === 0) return;
    try {
      const res = await create.mutateAsync({ org_id: orgId, emails: list, role });
      const urls = res.tokens.map((t) => ({
        email: t.email,
        url: `${window.location.origin}/invite/${encodeURIComponent(t.token)}`,
      }));
      setIssuedLinks(urls);
      toast({ title: `Sent ${urls.length} invite${urls.length === 1 ? "" : "s"}` });
      setEmails("");
    } catch (err) {
      toast({ title: "Invite failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  const onResend = async (id: string) => {
    if (!orgId) return;
    try {
      const res = await resend.mutateAsync({ id, org_id: orgId });
      const url = `${window.location.origin}/invite/${encodeURIComponent((res as { token: string }).token)}`;
      await navigator.clipboard.writeText(url).catch(() => {});
      toast({ title: "New link copied to clipboard" });
    } catch (err) {
      toast({ title: "Resend failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  const status = (inv: NonNullable<typeof invitations>[number]) => {
    if (inv.revoked_at) return <Badge variant="destructive">Revoked</Badge>;
    if (inv.accepted_at) return <Badge variant="secondary">Accepted</Badge>;
    if (new Date(inv.expires_at).getTime() < Date.now()) return <Badge variant="outline">Expired</Badge>;
    return <Badge>Pending</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Invitations</h2>
          <p className="text-sm text-muted-foreground">Send single or bulk invites. Tokens expire after 14 days.</p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setIssuedLinks([]); }}>
          <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" /> Invite</Button></DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Invite people</DialogTitle></DialogHeader>
            {issuedLinks.length === 0 ? (
              <div className="space-y-3">
                <div>
                  <Label htmlFor="emails">Emails</Label>
                  <Textarea id="emails" value={emails} onChange={(e) => setEmails(e.target.value)} rows={5} placeholder="one@example.com, two@example.com" />
                </div>
                <div>
                  <Label>Role</Label>
                  <Select value={role} onValueChange={(v) => setRole(v as (typeof ROLES)[number])}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Share these links with the invitees. They only appear once.</p>
                <div className="max-h-64 space-y-2 overflow-auto rounded-md border border-border p-2">
                  {issuedLinks.map((l) => (
                    <div key={l.email} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-mono">{l.email}</span>
                      <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(l.url)}>
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <DialogFooter>
              {issuedLinks.length === 0 ? (
                <>
                  <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button onClick={submit} disabled={!emails.trim() || create.isPending}>Send invites</Button>
                </>
              ) : (
                <Button onClick={() => setOpen(false)}>Done</Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead className="w-[120px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>}
            {!isLoading && (!invitations || invitations.length === 0) && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No invitations yet.</TableCell></TableRow>
            )}
            {invitations?.map((i) => (
              <TableRow key={i.id}>
                <TableCell className="font-mono text-xs">{i.email}</TableCell>
                <TableCell>{i.role}</TableCell>
                <TableCell>{status(i)}</TableCell>
                <TableCell className="text-muted-foreground">{new Date(i.expires_at).toLocaleDateString()}</TableCell>
                <TableCell className="flex gap-1">
                  {!i.accepted_at && !i.revoked_at && (
                    <>
                      <Button size="sm" variant="ghost" title="Resend" onClick={() => onResend(i.id)}>
                        <RotateCw className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" title="Revoke" onClick={() => revoke.mutate({ id: i.id, org_id: orgId! })}>
                        <X className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
