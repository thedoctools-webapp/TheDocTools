// Phase 4 | Audit log viewer. Read-only, filterable, CSV export.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, EmptyState } from "../dashUi";

const PAGE = 50;

const AdminAudit = () => {
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [since, setSince] = useState("");
  const [page, setPage] = useState(0);

  const { data } = useQuery({
    queryKey: ["admin-audit", action, entity, since, page],
    queryFn: async () => {
      let q = supabase
        .from("audit_logs")
        .select("id, actor_id, action, entity_type, entity_id, diff, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (action.trim()) q = q.ilike("action", `%${action.trim()}%`);
      if (entity.trim()) q = q.ilike("entity_type", `%${entity.trim()}%`);
      if (since) q = q.gte("created_at", new Date(since).toISOString());
      const { data: rows, count } = await q;
      return { rows: rows ?? [], total: count ?? 0 };
    },
  });

  const exportCsv = () => {
    const rows = data?.rows ?? [];
    const header = "created_at,actor_id,action,entity_type,entity_id\n";
    const body = rows
      .map((r) =>
        [r.created_at, r.actor_id ?? "", r.action, r.entity_type, r.entity_id ?? ""]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\n");
    const url = URL.createObjectURL(new Blob([header + body], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "audit-log.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE));

  return (
    <>
      <PageHeading
        title="Audit log"
        description="Append-only. No role, including admin, can edit or delete these rows."
        actions={
          <Button variant="outline" onClick={exportCsv}>
            Export CSV
          </Button>
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="Action" aria-label="Filter by action" />
        <Input value={entity} onChange={(e) => setEntity(e.target.value)} placeholder="Entity" aria-label="Filter by entity" />
        <Input type="date" value={since} onChange={(e) => setSince(e.target.value)} aria-label="From date" />
      </div>

      {(data?.rows.length ?? 0) === 0 ? (
        <EmptyState title="No audit entries match" />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Actor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data!.rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString()}
                  </TableCell>
                  <TableCell className="font-medium">{r.action}</TableCell>
                  <TableCell className="text-xs">
                    {r.entity_type} {r.entity_id ? `| ${String(r.entity_id).slice(0, 8)}` : ""}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {r.actor_id ? String(r.actor_id).slice(0, 8) : "system"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          Page {page + 1} of {pages}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      </div>
    </>
  );
};

export default AdminAudit;
