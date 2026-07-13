import { useParams } from "react-router-dom";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminTeams, useCreateTeam, useDeleteTeam } from "@/hooks/admin/useAdminDirectory";
import { toast } from "@/hooks/use-toast";

export default function TeamsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { data, isLoading } = useAdminTeams(orgId);
  const create = useCreateTeam();
  const del = useDeleteTeam();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const submit = async () => {
    if (!orgId) return;
    try {
      await create.mutateAsync({ org_id: orgId, name: name.trim(), slug: slug.trim() });
      toast({ title: "Team created" });
      setName(""); setSlug(""); setOpen(false);
    } catch (err) {
      toast({ title: "Create failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Teams</h2>
          <p className="text-sm text-muted-foreground">Collaboration groups inside this organization.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" /> New team</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create team</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label htmlFor="team-name">Name</Label><Input id="team-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div><Label htmlFor="team-slug">Slug</Label><Input id="team-slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))} /></div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={submit} disabled={!name || !slug}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Members</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>}
            {!isLoading && (!data || data.items.length === 0) && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No teams.</TableCell></TableRow>
            )}
            {data?.items.map((t) => {
              const memberCount = data.members.filter((m) => m.team_id === t.id).length;
              return (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell className="text-muted-foreground font-mono text-xs">{t.slug}</TableCell>
                  <TableCell>{memberCount}</TableCell>
                  <TableCell className="text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" onClick={() => del.mutate({ id: t.id, org_id: orgId! })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
