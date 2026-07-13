import { useParams } from "react-router-dom";
import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useAdminAudit } from "@/hooks/admin/useAdminDirectory";

export default function AuditPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [entityType, setEntityType] = useState<string>("");
  const { data, isLoading } = useAdminAudit(entityType ? { entity_type: entityType } : {});
  const rows = orgId ? data?.filter((r) => (r.diff as { org_id?: string })?.org_id === orgId || r.entity_id === orgId) : data;

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold">Audit log</h2>
        <p className="text-sm text-muted-foreground">Immutable record of writes to this organization.</p>
      </header>

      <Input
        placeholder="Filter by entity type (e.g. team, org, invitation)"
        value={entityType}
        onChange={(e) => setEntityType(e.target.value.trim())}
        className="max-w-sm"
      />

      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>Diff</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Loading...</TableCell></TableRow>}
            {!isLoading && (!rows || rows.length === 0) && (
              <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No audit rows.</TableCell></TableRow>
            )}
            {rows?.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</TableCell>
                <TableCell className="font-mono text-xs">{r.actor_id ?? "-"}</TableCell>
                <TableCell><span className="rounded bg-muted px-2 py-0.5 text-xs">{r.action}</span></TableCell>
                <TableCell className="text-xs">{r.entity_type ?? "-"}{r.entity_id ? `:${r.entity_id.slice(0, 8)}` : ""}</TableCell>
                <TableCell><pre className="max-w-md overflow-hidden whitespace-pre-wrap text-xs">{JSON.stringify(r.diff, null, 2)}</pre></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
