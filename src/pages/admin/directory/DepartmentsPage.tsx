import { useParams } from "react-router-dom";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminDepartments, useCreateDepartment, useDeleteDepartment } from "@/hooks/admin/useAdminDirectory";
import { toast } from "@/hooks/use-toast";

export default function DepartmentsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { data, isLoading } = useAdminDepartments(orgId);
  const create = useCreateDepartment();
  const del = useDeleteDepartment();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  const submit = async () => {
    if (!orgId) return;
    try {
      await create.mutateAsync({ org_id: orgId, name: name.trim(), code: code.trim() || null });
      toast({ title: "Department created" });
      setName(""); setCode(""); setOpen(false);
    } catch (err) {
      toast({ title: "Create failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Departments</h2>
          <p className="text-sm text-muted-foreground">Reporting structure. Independent of teams.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" /> New department</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create department</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label htmlFor="dept-name">Name</Label><Input id="dept-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div><Label htmlFor="dept-code">Code (optional)</Label><Input id="dept-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ENG-01" /></div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={submit} disabled={!name}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Cost center</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>}
            {!isLoading && (!data || data.length === 0) && (
              <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No departments.</TableCell></TableRow>
            )}
            {data?.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{d.name}</TableCell>
                <TableCell className="text-muted-foreground">{d.code ?? "-"}</TableCell>
                <TableCell className="text-muted-foreground">{d.cost_center ?? "-"}</TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" onClick={() => del.mutate({ id: d.id, org_id: orgId! })}>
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
