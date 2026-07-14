import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ToolDailyMetric {
  tool_id: string;
  day: string;
  executions: number;
  successes: number;
  failures: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  p99_latency_ms: number;
  ai_tokens_in: number;
  ai_tokens_out: number;
  credits_consumed: number;
  unique_users: number;
}

export interface ToolAnalyticsRow {
  tool_id: string;
  tool_title: string;
  tool_slug: string;
  executions: number;
  successes: number;
  failures: number;
  unique_users: number;
  credits_consumed: number;
  avg_p95_latency_ms: number;
}

export function useToolAnalytics(days = 30) {
  return useQuery({
    queryKey: ["admin", "tool-analytics", days],
    queryFn: async () => {
      const since = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from("tool_execution_metrics_daily")
        .select("tool_id, day, executions, successes, failures, p50_latency_ms, p95_latency_ms, p99_latency_ms, ai_tokens_in, ai_tokens_out, credits_consumed, unique_users, tools(title,slug)")
        .gte("day", since)
        .order("day", { ascending: false })
        .limit(2000);
      if (error) throw error;

      const daily = (data ?? []) as any[];
      const byTool = new Map<string, ToolAnalyticsRow>();
      let totalExec = 0, totalSucc = 0, totalFail = 0, totalCredits = 0;
      const usersSet = new Set<number>();

      for (const r of daily) {
        totalExec += r.executions ?? 0;
        totalSucc += r.successes ?? 0;
        totalFail += r.failures ?? 0;
        totalCredits += Number(r.credits_consumed ?? 0);
        const key = r.tool_id;
        const prev = byTool.get(key);
        if (prev) {
          prev.executions += r.executions ?? 0;
          prev.successes += r.successes ?? 0;
          prev.failures += r.failures ?? 0;
          prev.credits_consumed += Number(r.credits_consumed ?? 0);
          prev.unique_users = Math.max(prev.unique_users, r.unique_users ?? 0);
          prev.avg_p95_latency_ms = Math.max(prev.avg_p95_latency_ms, r.p95_latency_ms ?? 0);
        } else {
          byTool.set(key, {
            tool_id: key,
            tool_title: r.tools?.title ?? "Unknown",
            tool_slug: r.tools?.slug ?? "",
            executions: r.executions ?? 0,
            successes: r.successes ?? 0,
            failures: r.failures ?? 0,
            unique_users: r.unique_users ?? 0,
            credits_consumed: Number(r.credits_consumed ?? 0),
            avg_p95_latency_ms: r.p95_latency_ms ?? 0,
          });
        }
      }

      const byDay = new Map<string, { day: string; executions: number; successes: number; failures: number }>();
      for (const r of daily) {
        const d = r.day;
        const cur = byDay.get(d) ?? { day: d, executions: 0, successes: 0, failures: 0 };
        cur.executions += r.executions ?? 0;
        cur.successes += r.successes ?? 0;
        cur.failures += r.failures ?? 0;
        byDay.set(d, cur);
      }

      return {
        totals: {
          executions: totalExec,
          successes: totalSucc,
          failures: totalFail,
          credits: totalCredits,
          successRate: totalExec > 0 ? totalSucc / totalExec : 0,
        },
        rows: Array.from(byTool.values()).sort((a, b) => b.executions - a.executions),
        timeseries: Array.from(byDay.values()).sort((a, b) => a.day.localeCompare(b.day)),
      };
    },
    staleTime: 60_000,
  });
}

export function useRefreshToolMetrics() {
  const qc = useQueryClient();
  return useMutation<number, Error, number>({
    mutationFn: async (days: number = 30) => {
      const { data, error } = await (supabase as any).rpc("refresh_tool_metrics_daily", { _days: days });
      if (error) throw error;
      return (data as number) ?? 0;
    },
    onSuccess: (rows) => {
      toast.success(`Rollup refreshed (${rows ?? 0} rows updated)`);
      qc.invalidateQueries({ queryKey: ["admin", "tool-analytics"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Rollup failed"),
  });
}
