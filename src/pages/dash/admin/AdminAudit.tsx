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
import AuditInsights from "@/components/dash/AuditInsights";
import { csvCell } from "@/tools/shared/csv";

const PAGE = 50;

// Event categories map to action/entity prefixes written by log_audit.
const CATEGORIES: Record<string, { label: string; or: string }> = {
  all: { label: "All events", or: "" },
  auth: { label: "Sign-in and 2FA", or: "action.ilike.auth%,action.ilike.%login%,action.ilike.%mfa%,action.ilike.%signin%,entity_type.eq.auth" },
  role: { label: "Roles and access", or: "action.ilike.%role%,action.ilike.%suspend%,entity_type.eq.user_roles" },
  billing: { label: "Billing", or: "action.ilike.%billing%,action.ilike.%subscription%,action.ilike.%invoice%,entity_type.ilike.%billing%" },
  data: { label: "Data access", or: "action.ilike.%export%,action.ilike.%read%,action.ilike.%view%,action.ilike.%download%" },
};

type Filters = { action: string; entity: string; since: string; category: string };
const applyFilters = <T,>(q: T, f: Filters): T => {
  // deno-lint-ignore no-explicit-any
  let x = q as any;
  if (f.action.trim()) x = x.ilike("action", `%${f.action.trim()}%`);
  if (f.entity.trim()) x = x.ilike("entity_type", `%${f.entity.trim()}%`);
  if (f.since) x = x.gte("created_at", new Date(f.since).toISOString());
  if (CATEGORIES[f.category]?.or) x = x.or(CATEGORIES[f.category].or);
  return x as T;
};
const COLS = "id, actor_id, action, entity_type, entity_id, diff, created_at";

const AdminAudit = () => {
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [since, setSince] = useState("");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const filters = { action, entity, since, category };

  const { data } = useQuery({
    queryKey: ["admin-audit", action, entity, since, category, page],
    queryFn: async () => {
      const q = applyFilters(
        supabase.from("audit_logs").select(COLS, { count: "exact" }).order("created_at", { ascending: false }),
        filters,
      ).range(page * PAGE, page * PAGE + PAGE - 1);
      const { data: rows, count } = await q;
      return { rows: rows ?? [], total: count ?? 0 };
    },
  });

  const exportCsv = async () => {
    setExporting(true);
    const rows: NonNullable<typeof data>["rows"] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data: chunk } = await applyFilters(
        supabase.from("audit_logs").select(COLS).order("created_at", { ascending: false }),
        filters,
      ).range(from, from + 999);
      rows.push(...(chunk ?? []));
      if (!chunk || chunk.length < 1000) break;
    }
    setExporting(false);
    const header = "created_at,actor_id,action,entity_type,entity_id\n";
    const body = rows
      .map((r) =>
        [r.created_at, r.actor_id ?? "", r.action, r.entity_type, r.entity_id ?? ""]
          .map((v) => csvCell(String(v)))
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
          <Button variant="outline" onClick={exportCsv} disabled={exporting}>
            {exporting ? "Exporting..." : "Export all matching (CSV)"}
          </Button>
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        <select
          value={category}
          onChange={(e) => { setCategory(e.target.value); setPage(0); }}
          aria-label="Event category"
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="Action" aria-label="Filter by action" />
        <Input value={entity} onChange={(e) => setEntity(e.target.value)} placeholder="Entity" aria-label="Filter by entity" />
        <Input type="date" value={since} onChange={(e) => setSince(e.target.value)} aria-label="From date" />
      </div>

      <AuditInsights rows={data?.rows ?? []} filters={{ category, action, entity, since }} />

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
