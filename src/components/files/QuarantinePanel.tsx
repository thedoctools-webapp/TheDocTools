// Admin panel: lists quarantined / infected files and offers a manual re-scan.
import { useCallback, useEffect, useState } from "react";
import { listQuarantined, rescanFile, deleteFile } from "@/lib/files";
import type { FileAsset } from "@/lib/files/types";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCcw, Trash2, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export function QuarantinePanel() {
  const [rows, setRows] = useState<FileAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await listQuarantined());
    } catch (e) {
      toast({ title: "Load failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRescan = async (id: string) => {
    try {
      setBusy(id);
      const res = await rescanFile(id);
      toast({ title: "Rescan queued", description: `Status: ${res.status}` });
      await load();
    } catch (e) {
      toast({ title: "Rescan failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const handlePurge = async (id: string) => {
    if (!window.confirm("Permanently delete this file?")) return;
    try {
      setBusy(id);
      await deleteFile(id, true);
      toast({ title: "File purged" });
      await load();
    } catch (e) {
      toast({ title: "Delete failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="rounded-md border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <h2 className="text-sm font-semibold">Quarantined files</h2>
        </div>
        <Button size="sm" variant="ghost" onClick={load} disabled={loading}>
          <RefreshCcw className={`mr-1 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </header>
      {loading ? (
        <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading...
        </div>
      ) : rows.length === 0 ? (
        <div className="px-4 py-6 text-center text-sm text-muted-foreground">No quarantined files</div>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-4 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{a.display_name || a.original_name}</div>
                <div className="text-xs text-muted-foreground">
                  {a.mime_type} | status: {a.status} | scan: {a.virus_scan_status ?? "n/a"}
                </div>
              </div>
              <Button size="sm" variant="outline" disabled={busy === a.id} onClick={() => handleRescan(a.id)}>
                <RefreshCcw className="mr-1 h-3.5 w-3.5" /> Rescan
              </Button>
              <Button size="sm" variant="ghost" disabled={busy === a.id} onClick={() => handlePurge(a.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default QuarantinePanel;
