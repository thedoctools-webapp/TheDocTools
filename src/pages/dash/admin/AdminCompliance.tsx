// Phase 4 | Compliance Center. These records back the public trust badges.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, EmptyState } from "../dashUi";

const STATUSES = ["planned", "in_progress", "active", "expired"];

const AdminCompliance = () => {
  const qc = useQueryClient();

  const { data = [] } = useQuery({
    queryKey: ["admin-compliance"],
    queryFn: async () => {
      const { data } = await supabase
        .from("compliance_docs")
        .select("id, name, framework, status, evidence_url, reviewed_at")
        .order("name");
      return data ?? [];
    },
  });

  const update = async (id: string, patch: Record<string, unknown>) => {
    const { error } = await supabase.from("compliance_docs").update(patch as never).eq("id", id);
    if (error) {
      toast.error("Could not save", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: "admin.compliance.update",
      _entity_type: "compliance_doc",
      _entity_id: id,
      _diff: patch as never,
    });
    qc.invalidateQueries({ queryKey: ["admin-compliance"] });
  };

  return (
    <>
      <PageHeading title="Compliance Center" description="Frameworks, status and evidence." />
      {data.length === 0 ? (
        <EmptyState title="No records yet" />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Framework</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last reviewed</TableHead>
                <TableHead className="text-right">Evidence</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <span className="font-medium text-foreground">{d.name}</span>
                    {d.framework && (
                      <span className="ml-2 text-xs text-muted-foreground">{d.framework}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={d.status}
                      onValueChange={(v) => update(d.id, { status: v })}
                    >
                      <SelectTrigger className="w-[9.5rem]" aria-label={`Status for ${d.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s.replace("_", " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {d.reviewed_at ? new Date(d.reviewed_at).toLocaleDateString() : "never"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => update(d.id, { reviewed_at: new Date().toISOString() })}
                    >
                      Mark reviewed
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
};

export default AdminCompliance;
