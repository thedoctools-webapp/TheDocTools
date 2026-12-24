// Admin observability panel for the File Platform.
// Aggregates recent file_events + file_assets metrics and evaluates them
// against SLOs defined in src/lib/files/slo.ts.
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle2, Activity, HardDrive } from "lucide-react";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { FILE_PLATFORM_SLOS, evaluateSlo, type FilePlatformSlo } from "@/lib/files/slo";

interface OpStat {
  op: FilePlatformSlo["op"];
  total: number;
  errors: number;
  successRate: number;
}

interface PlatformStats {
  ops: OpStat[];
  totalAssets: number;
  quarantined: number;
  pendingScans: number;
  bytesUsed: number;
}

async function loadStats(): Promise<PlatformStats> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const eventTypes: Record<FilePlatformSlo["op"], { ok: string[]; err: string[] }> = {
    upload: { ok: ["file.upload.success", "upload.completed"], err: ["file.upload.error", "upload.failed"] },
    download: { ok: ["file.download.success", "download.issued"], err: ["file.download.error", "download.failed"] },
    delete: { ok: ["file.delete.success", "delete.completed"], err: ["file.delete.error", "delete.failed"] },
  };

  const ops: OpStat[] = [];
  for (const slo of FILE_PLATFORM_SLOS) {
    const types = eventTypes[slo.op];
    const [okRes, errRes] = await Promise.all([
      supabase
        .from("file_events")
        .select("id", { count: "exact", head: true })
        .in("event_type", types.ok)
        .gte("occurred_at", since),
      supabase
        .from("file_events")
        .select("id", { count: "exact", head: true })
        .in("event_type", types.err)
        .gte("occurred_at", since),
    ]);
    const ok = okRes.count ?? 0;
    const err = errRes.count ?? 0;
    const total = ok + err;
    ops.push({ op: slo.op, total, errors: err, successRate: total === 0 ? 1 : ok / total });
  }

  const [assetsRes, quarRes, pendRes, quotaRows] = await Promise.all([
    supabase.from("file_assets").select("id", { count: "exact", head: true }).is("deleted_at", null),
    supabase.from("file_assets").select("id", { count: "exact", head: true }).eq("virus_scan_status", "infected"),
    supabase.from("file_assets").select("id", { count: "exact", head: true }).eq("virus_scan_status", "pending"),
    // Every quota record is read in pages so the storage total is complete.
    readAllRows<{ bytes_used: number | null }>("file_quota_usage", (lo, hi) =>
      supabase.from("file_quota_usage").select("bytes_used").order("id", { ascending: true }).range(lo, hi)),
  ]);

  const bytesUsed = quotaRows.reduce((sum, r: { bytes_used: number | null }) => sum + Number(r.bytes_used ?? 0), 0);

  return {
    ops,
    totalAssets: assetsRes.count ?? 0,
    quarantined: quarRes.count ?? 0,
    pendingScans: pendRes.count ?? 0,
    bytesUsed,
  };
}

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(1)} ${units[i]}`;
}

const statusStyles = {
  healthy: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  degraded: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  breach: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  unknown: "bg-muted text-muted-foreground border-border",
} as const;

export function FilePlatformPanel() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "file-platform-stats"],
    queryFn: loadStats,
    refetchInterval: 30_000,
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <HardDrive className="h-4 w-4" /> File Platform
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">Last 24h | SLOs from files/slo.ts</p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-lg" />
            ))}
          </div>
        ) : error ? (
          <div className="text-sm text-destructive">Failed to load: {(error as Error).message}</div>
        ) : !data ? null : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {data.ops.map((s) => {
                const evalRes = evaluateSlo(s.op, s.successRate, 0);
                const style = statusStyles[evalRes.status];
                const Icon = evalRes.status === "healthy" ? CheckCircle2 : AlertTriangle;
                return (
                  <div key={s.op} className={`rounded-lg border p-3 ${style}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium uppercase tracking-wide">{s.op}</span>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="mt-2 text-2xl font-semibold">
                      {(s.successRate * 100).toFixed(2)}%
                    </div>
                    <div className="text-xs opacity-80 mt-1">
                      {s.total} ops | {s.errors} errors
                    </div>
                    <div className="text-[10px] mt-1 opacity-70">
                      target {(evalRes.slo?.successRateTarget ?? 0) * 100}%
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-4 pt-2 border-t border-border">
              <Metric label="Active assets" value={data.totalAssets.toLocaleString()} icon={<Activity className="h-3.5 w-3.5" />} />
              <Metric label="Storage used" value={fmtBytes(data.bytesUsed)} />
              <Metric
                label="Quarantined"
                value={data.quarantined.toLocaleString()}
                tone={data.quarantined > 0 ? "warn" : undefined}
              />
              <Metric
                label="Pending scans"
                value={data.pendingScans.toLocaleString()}
                tone={data.pendingScans > 10 ? "warn" : undefined}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({ label, value, icon, tone }: { label: string; value: string; icon?: React.ReactNode; tone?: "warn" }) {
  return (
    <div className="rounded-md border border-border p-2.5">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className={`mt-1 text-lg font-semibold ${tone === "warn" ? "text-amber-400" : ""}`}>{value}</div>
    </div>
  );
}

export default FilePlatformPanel;
