import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import ToolPageShell from "@/components/ToolPageShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, AlertTriangle, Target } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useMemo, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type VitalsRow = {
  day: string;
  path: string;
  metric: string;
  samples: number;
  p50: number | null;
  p75: number | null;
  p95: number | null;
  poor_ratio: number | null;
};

type ErrorRow = {
  id: string;
  first_seen_at: string;
  last_seen_at: string;
  count: number;
  service: string | null;
  message: string | null;
  fingerprint: string | null;
  resolved: boolean;
};

type SloRow = {
  id: string;
  slug: string;
  name: string;
  metric: string;
  target_pct: number | null;
  current_pct: number | null;
  error_budget_remaining_pct: number | null;
  window_days: number | null;
  owner: string | null;
  measured_at: string | null;
};

const METRIC_TARGETS: Record<string, { good: number; poor: number; unit: string }> = {
  LCP: { good: 2500, poor: 4000, unit: "ms" },
  INP: { good: 200, poor: 500, unit: "ms" },
  CLS: { good: 0.1, poor: 0.25, unit: "" },
  FCP: { good: 1800, poor: 3000, unit: "ms" },
  TTFB: { good: 800, poor: 1800, unit: "ms" },
};

function scoreBadge(metric: string, value: number | null) {
  if (value == null) return <span className="text-muted-foreground">—</span>;
  const t = METRIC_TARGETS[metric];
  if (!t) return <span>{value.toFixed(2)}</span>;
  const cls = value <= t.good ? "text-success" : value <= t.poor ? "text-warning" : "text-destructive";
  const display = metric === "CLS" ? value.toFixed(3) : Math.round(value).toString();
  return <span className={cls}>{display}{t.unit}</span>;
}

const AdminPerformance = () => {
  const [metric, setMetric] = useState<string>("LCP");

  const vitalsQuery = useQuery({
    queryKey: ["page_vitals_daily", metric],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("page_vitals_daily", {});
      if (error) throw error;
      return (data ?? []) as VitalsRow[];
    },
    staleTime: 60_000,
  });

  const errorsQuery = useQuery({
    queryKey: ["recent_critical_errors"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("recent_critical_errors", { _limit: 50 });
      if (error) throw error;
      return (data ?? []) as ErrorRow[];
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const slosQuery = useQuery({
    queryKey: ["service_slos"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("service_slos")
        .select("id, slug, name, metric, target_pct, current_pct, error_budget_remaining_pct, window_days, owner, measured_at")
        .eq("is_active", true)
        .order("slug", { ascending: true });
      if (error) throw error;
      return (data ?? []) as SloRow[];
    },
    staleTime: 60_000,
  });

  const filtered = useMemo(
    () => (vitalsQuery.data ?? []).filter((r) => r.metric === metric).slice(0, 100),
    [vitalsQuery.data, metric]
  );

  const aggregate = useMemo(() => {
    if (!filtered.length) return null;
    const samples = filtered.reduce((s, r) => s + Number(r.samples), 0);
    const p75 = filtered.reduce((s, r) => s + Number(r.p75 ?? 0) * Number(r.samples), 0) / (samples || 1);
    const poor = filtered.reduce((s, r) => s + Number(r.poor_ratio ?? 0) * Number(r.samples), 0) / (samples || 1);
    return { samples, p75, poor };
  }, [filtered]);

  return (
    <ToolPageShell
      title="Performance & Alerts"
      description="Core Web Vitals field data (last 30 days) and unresolved error alerts"
      icon={Activity}
      colorClass="bg-role-data"
    >
      <div className="space-y-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" />
              Service level objectives
            </CardTitle>
            <Badge variant="secondary">{slosQuery.data?.length ?? 0} active</Badge>
          </CardHeader>
          <CardContent>
            {slosQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : (slosQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                No active SLOs. Define targets in the service_slos table.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {slosQuery.data!.map((s) => {
                  const target = Number(s.target_pct ?? 0);
                  const current = Number(s.current_pct ?? 0);
                  const budget = Number(s.error_budget_remaining_pct ?? 0);
                  const meeting = current >= target;
                  return (
                    <div key={s.id} className="rounded-lg border p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-sm">{s.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{s.metric} | {s.window_days ?? 30}d</p>
                        </div>
                        <Badge variant={meeting ? "secondary" : "destructive"}>
                          {meeting ? "On track" : "At risk"}
                        </Badge>
                      </div>
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-muted-foreground">Current</span>
                        <span className="font-mono">
                          <span className={meeting ? "text-success" : "text-destructive"}>{current.toFixed(2)}%</span>
                          <span className="text-muted-foreground"> / {target.toFixed(2)}%</span>
                        </span>
                      </div>
                      <Progress value={Math.min(100, (current / (target || 1)) * 100)} className="h-2" />
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-muted-foreground">Error budget left</span>
                        <span className={`font-mono ${budget < 20 ? "text-destructive" : budget < 50 ? "text-warning" : "text-success"}`}>
                          {budget.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base">Core Web Vitals</CardTitle>
            <Select value={metric} onValueChange={setMetric}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.keys(METRIC_TARGETS).map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            {aggregate && (
              <div className="grid grid-cols-3 gap-4 mb-6 rounded-lg bg-muted/40 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Samples (30d)</p>
                  <p className="text-2xl font-display font-semibold">{aggregate.samples.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Weighted p75</p>
                  <p className="text-2xl font-display font-semibold">{scoreBadge(metric, aggregate.p75)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Poor ratio</p>
                  <p className="text-2xl font-display font-semibold">
                    {(aggregate.poor * 100).toFixed(1)}%
                  </p>
                </div>
              </div>
            )}
            {vitalsQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground py-12 text-center">
                No {metric} samples yet. Data appears once RUM has been running for a while.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground uppercase border-b">
                    <tr>
                      <th className="text-left py-2 pr-4">Day</th>
                      <th className="text-left py-2 pr-4">Path</th>
                      <th className="text-right py-2 pr-4">Samples</th>
                      <th className="text-right py-2 pr-4">p50</th>
                      <th className="text-right py-2 pr-4">p75</th>
                      <th className="text-right py-2 pr-4">p95</th>
                      <th className="text-right py-2">Poor%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r, i) => (
                      <tr key={`${r.day}-${r.path}-${i}`} className="border-b border-border/40">
                        <td className="py-2 pr-4 font-mono text-xs">{r.day}</td>
                        <td className="py-2 pr-4 truncate max-w-xs">{r.path}</td>
                        <td className="py-2 pr-4 text-right">{r.samples}</td>
                        <td className="py-2 pr-4 text-right">{scoreBadge(metric, r.p50)}</td>
                        <td className="py-2 pr-4 text-right">{scoreBadge(metric, r.p75)}</td>
                        <td className="py-2 pr-4 text-right">{scoreBadge(metric, r.p95)}</td>
                        <td className="py-2 text-right">
                          {r.poor_ratio != null ? `${(Number(r.poor_ratio) * 100).toFixed(0)}%` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" />
              Unresolved errors (last 7 days)
            </CardTitle>
            <Badge variant={(errorsQuery.data?.length ?? 0) > 0 ? "destructive" : "secondary"}>
              {errorsQuery.data?.length ?? 0}
            </Badge>
          </CardHeader>
          <CardContent>
            {errorsQuery.isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (errorsQuery.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                No unresolved critical errors. Nice.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground uppercase border-b">
                    <tr>
                      <th className="text-left py-2 pr-4">Last seen</th>
                      <th className="text-left py-2 pr-4">Service</th>
                      <th className="text-left py-2 pr-4">Message</th>
                      <th className="text-right py-2">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errorsQuery.data!.map((e) => (
                      <tr key={e.id} className="border-b border-border/40">
                        <td className="py-2 pr-4 font-mono text-xs">
                          {new Date(e.last_seen_at).toLocaleString()}
                        </td>
                        <td className="py-2 pr-4">{e.service ?? "—"}</td>
                        <td className="py-2 pr-4 truncate max-w-md">{e.message ?? "—"}</td>
                        <td className="py-2 text-right">
                          <Badge variant={e.count > 10 ? "destructive" : "secondary"}>{e.count}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ToolPageShell>
  );
};

export default AdminPerformance;
