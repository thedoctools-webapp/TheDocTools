import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Plus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { useAdminOrgs, useCreateOrg, useDeleteOrg, useRestoreOrg } from "@/hooks/admin/useAdminDirectory";

export default function OrgsList() {
  const { data: orgs, isLoading } = useAdminOrgs();
  const createOrg = useCreateOrg();
  const deleteOrg = useDeleteOrg();
  const restoreOrg = useRestoreOrg();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const submit = async () => {
    try {
      await createOrg.mutateAsync({ name: name.trim(), slug: slug.trim() });
      toast({ title: "Organization created" });
      setOpen(false);
      setName("");
      setSlug("");
    } catch (err) {
      toast({ title: "Create failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Organizations</h2>
          <p className="text-sm text-muted-foreground">All organizations you can administer.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" /> New organization</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create organization</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Inc" />
              </div>
              <div>
                <Label htmlFor="slug">Slug</Label>
                <Input id="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))} placeholder="acme" />
                <p className="mt-1 text-xs text-muted-foreground">Lowercase letters, digits, and hyphens.</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={submit} disabled={createOrg.isPending || !name || !slug}>Create</Button>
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
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-[120px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>
            )}
            {!isLoading && (!orgs || orgs.length === 0) && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No organizations yet.</TableCell></TableRow>
            )}
            {orgs?.map((org) => (
              <TableRow key={org.id}>
                <TableCell>
                  <Link to={`/admin/directory/orgs/${org.id}`} className="flex items-center gap-2 hover:underline">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{org.name}</span>
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">{org.slug}</TableCell>
                <TableCell>
                  {org.deleted_at ? <Badge variant="destructive">Pending delete</Badge> : <Badge variant="secondary">Active</Badge>}
                </TableCell>
                <TableCell className="text-muted-foreground">{new Date(org.created_at).toLocaleDateString()}</TableCell>
                <TableCell>
                  {org.deleted_at ? (
                    <Button size="sm" variant="ghost" onClick={() => restoreOrg.mutate(org.id)}>
                      <Undo2 className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => deleteOrg.mutate(org.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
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
