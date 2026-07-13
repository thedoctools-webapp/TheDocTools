import { useParams } from "react-router-dom";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminWorkspaces, useCreateWorkspace, useDeleteWorkspace } from "@/hooks/admin/useAdminDirectory";
import { toast } from "@/hooks/use-toast";

export default function WorkspacesPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { data: workspaces, isLoading } = useAdminWorkspaces(orgId);
  const create = useCreateWorkspace();
  const del = useDeleteWorkspace();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const submit = async () => {
    if (!orgId) return;
    try {
      await create.mutateAsync({ org_id: orgId, name: name.trim() });
      toast({ title: "Workspace created" });
      setName("");
      setOpen(false);
    } catch (err) {
      toast({ title: "Create failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Workspaces</h2>
          <p className="text-sm text-muted-foreground">Content and billing subunits inside this organization.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" /> New workspace</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create workspace</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Label htmlFor="ws-name">Name</Label>
              <Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={submit} disabled={!name || create.isPending}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>}
            {!isLoading && (!workspaces || workspaces.length === 0) && (
              <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">No workspaces.</TableCell></TableRow>
            )}
            {workspaces?.map((w) => (
              <TableRow key={w.id}>
                <TableCell className="font-medium">{w.name}</TableCell>
                <TableCell className="text-muted-foreground">{new Date(w.created_at).toLocaleDateString()}</TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" onClick={() => del.mutate({ id: w.id, org_id: orgId! })}>
                    <Trash2 className="h-4 w-4" />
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
