// Phase 6: enterprise observability KPI cards.
// Aggregates from tool_usage_daily, service_logs, outbox_events, error_reports.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, AlertTriangle, Inbox, Zap, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface Kpi {
  label: string;
  value: string | number;
  hint?: string;
  icon: typeof Activity;
  tone?: "default" | "warning" | "danger";
}

async function loadKpis(): Promise<Kpi[]> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const since7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [runs7, errors24, outboxPending, outboxFailed, activeErrors] = await Promise.all([
    supabase.from("tool_usage_daily").select("count").gte("day", since7),
    supabase.from("service_logs").select("id", { count: "exact", head: true }).eq("level", "error").gte("created_at", since),
    supabase.from("outbox_events").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("outbox_events").select("id", { count: "exact", head: true }).eq("status", "failed"),
    supabase.from("error_reports").select("id", { count: "exact", head: true }).eq("resolved", false),
  ]);

  const runsTotal = (runs7.data ?? []).reduce((s, r: any) => s + (r.count ?? 0), 0);

  return [
    { label: "Tool runs | last 7d", value: runsTotal.toLocaleString(), icon: TrendingUp, hint: "Aggregated from tool_usage_daily" },
    { label: "Errors | last 24h", value: errors24.count ?? 0, icon: AlertTriangle, tone: (errors24.count ?? 0) > 10 ? "danger" : "default" },
    { label: "Outbox pending", value: outboxPending.count ?? 0, icon: Inbox, tone: (outboxPending.count ?? 0) > 100 ? "warning" : "default" },
    { label: "Outbox failed", value: outboxFailed.count ?? 0, icon: Zap, tone: (outboxFailed.count ?? 0) > 0 ? "danger" : "default" },
    { label: "Open error groups", value: activeErrors.count ?? 0, icon: Activity, tone: (activeErrors.count ?? 0) > 0 ? "warning" : "default" },
  ];
}

export default function ObservabilityDashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["obs.kpis"],
    queryFn: loadKpis,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Live health</CardTitle>
      </CardHeader>
      <CardContent>
        {error && (
          <p className="text-sm text-destructive">Failed to load KPIs. Check RLS on service/outbox tables.</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(isLoading ? Array.from({ length: 5 }) : data ?? []).map((k: any, i: number) => (
            <div
              key={i}
              className={cn(
                "rounded-lg border bg-card p-4",
                k?.tone === "danger" && "border-destructive/40 bg-destructive/5",
                k?.tone === "warning" && "border-yellow-500/40 bg-yellow-500/5",
              )}
            >
              {isLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <k.icon className="h-3.5 w-3.5" />
                    {k.label}
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight">{k.value}</div>
                  {k.hint && <div className="mt-1 text-[11px] text-muted-foreground">{k.hint}</div>}
                </>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
