// Wave 3: /executions — user-facing recent Execution Engine runs.
// Reads via executionClient.list(), supports download / retry / cancel.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { RefreshCcw, XCircle, Download, Loader2, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { executionClient } from "@/lib/execution/client";
import type { ExecutionRecord } from "@/lib/execution/types";

const TERMINAL = new Set(["succeeded", "failed", "canceled", "dead_lettered", "timed_out"]);

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { icon: any; variant: any; label: string }> = {
    succeeded: { icon: CheckCircle2, variant: "default", label: "Succeeded" },
    failed: { icon: AlertTriangle, variant: "destructive", label: "Failed" },
    dead_lettered: { icon: AlertTriangle, variant: "destructive", label: "Dead-lettered" },
    canceled: { icon: XCircle, variant: "secondary", label: "Canceled" },
    running: { icon: Loader2, variant: "default", label: "Running" },
    queued: { icon: Clock, variant: "outline", label: "Queued" },
    timed_out: { icon: AlertTriangle, variant: "destructive", label: "Timed out" },
  };
  const { icon: Icon, variant, label } = map[status] ?? { icon: Clock, variant: "outline", label: status };
  return (
    <Badge variant={variant} className="gap-1">
      <Icon className={`h-3 w-3 ${status === "running" ? "animate-spin" : ""}`} />
      {label}
    </Badge>
  );
}

export default function Executions() {
  const { id } = useParams();
  const [items, setItems] = useState<ExecutionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const { items } = await executionClient.list({ limit: 50 });
      setItems(items);
    } catch (e: any) {
      toast.error("Failed to load executions", { description: e?.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);
  useEffect(() => {
    // Auto-poll while any row is non-terminal
    if (!items.some((i) => !TERMINAL.has(i.status))) return;
    const t = setInterval(refresh, 5_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const onRetry = async (execId: string) => {
    setBusy(execId);
    try {
      await executionClient.retry(execId);
      toast.success("Retry queued");
      await refresh();
    } catch (e: any) {
      toast.error("Retry failed", { description: e?.message });
    } finally {
      setBusy(null);
    }
  };

  const onCancel = async (execId: string) => {
    setBusy(execId);
    try {
      await executionClient.cancel(execId);
      toast.success("Canceled");
      await refresh();
    } catch (e: any) {
      toast.error("Cancel failed", { description: e?.message });
    } finally {
      setBusy(null);
    }
  };

  const onDownload = async (execId: string) => {
    setBusy(execId);
    try {
      const res = await executionClient.result(execId);
      if (!res.result_ref && !(res.artifacts ?? []).length) {
        toast.info("No downloadable artifact for this execution");
        return;
      }
      // Prefer artifact bucket/key when present; otherwise show result_ref inline
      const art = (res.artifacts ?? [])[0] as any;
      if (art?.storage_key) {
        toast.success("Artifact ready", { description: art.storage_key });
      } else if (res.result_ref) {
        toast.success("Result", { description: String(res.result_ref).slice(0, 200) });
      }
    } catch (e: any) {
      toast.error("Failed to fetch result", { description: e?.message });
    } finally {
      setBusy(null);
    }
  };

  const filtered = id ? items.filter((i) => i.id === id) : items;

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Executions</h1>
          <p className="text-sm text-muted-foreground">Recent runs of the execution engine.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCcw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {loading && !items.length && (
        <div className="text-sm text-muted-foreground">Loading…</div>
      )}

      {!loading && !filtered.length && (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No executions yet. Runs from tools that use the execution engine will appear here.
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {filtered.map((exec) => (
          <Card key={exec.id}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Link to={`/executions/${exec.id}`} className="hover:underline">
                  {exec.tool_slug}
                </Link>
                <StatusBadge status={exec.status} />
              </CardTitle>
              <div className="text-xs text-muted-foreground">
                {new Date(exec.created_at as any).toLocaleString()}
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2 pt-0 text-xs text-muted-foreground">
              <span>v{exec.tool_version ?? "-"}</span>
              <span>·</span>
              <span>priority: {exec.priority}</span>
              <div className="ml-auto flex gap-2">
                {exec.status === "succeeded" && (
                  <Button size="sm" variant="outline" disabled={busy === exec.id} onClick={() => onDownload(exec.id)}>
                    <Download className="mr-1 h-3 w-3" /> Result
                  </Button>
                )}
                {["failed", "dead_lettered", "canceled", "timed_out"].includes(exec.status) && (
                  <Button size="sm" variant="outline" disabled={busy === exec.id} onClick={() => onRetry(exec.id)}>
                    <RefreshCcw className="mr-1 h-3 w-3" /> Retry
                  </Button>
                )}
                {!TERMINAL.has(exec.status) && (
                  <Button size="sm" variant="ghost" disabled={busy === exec.id} onClick={() => onCancel(exec.id)}>
                    <XCircle className="mr-1 h-3 w-3" /> Cancel
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
