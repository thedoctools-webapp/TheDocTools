// Wave O | Per-user AI usage dashboard.
// Shows recent AI runs, token counts, credits spent, and daily rollups
// so users can see where their AI credits are going.

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Helmet } from "react-helmet-async";

interface AiRunRow {
  id: string;
  model: string | null;
  operation: string | null;
  status: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  credits: number | null;
  created_at: string;
}

export default function AiUsage() {
  const [loading, setLoading] = useState(true);
  const [runs, setRuns] = useState<AiRunRow[]>([]);
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
      const [runsRes, credRes] = await Promise.all([
        supabase
          .from("ai_runs")
          .select("id, model, operation, status, input_tokens, output_tokens, credits, created_at")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(200),
        supabase.from("ai_credits").select("balance").maybeSingle(),
      ]);
      if (!alive) return;
      setRuns((runsRes.data ?? []) as AiRunRow[]);
      setBalance(credRes.data ? Number(credRes.data.balance ?? 0) : null);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  const totals = useMemo(() => {
    let tokens = 0, credits = 0, failed = 0;
    for (const r of runs) {
      tokens += (r.input_tokens ?? 0) + (r.output_tokens ?? 0);
      credits += Number(r.credits ?? 0);
      if (r.status === "failed" || r.status === "error") failed += 1;
    }
    return { tokens, credits, failed, total: runs.length };
  }, [runs]);

  const byDay = useMemo(() => {
    const map = new Map<string, { runs: number; tokens: number; credits: number }>();
    for (const r of runs) {
      const day = r.created_at.slice(0, 10);
      const cur = map.get(day) ?? { runs: 0, tokens: 0, credits: 0 };
      cur.runs += 1;
      cur.tokens += (r.input_tokens ?? 0) + (r.output_tokens ?? 0);
      cur.credits += Number(r.credits ?? 0);
      map.set(day, cur);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 14);
  }, [runs]);

  const byModel = useMemo(() => {
    const map = new Map<string, { runs: number; tokens: number; credits: number }>();
    for (const r of runs) {
      const key = r.model ?? "unknown";
      const cur = map.get(key) ?? { runs: 0, tokens: 0, credits: 0 };
      cur.runs += 1;
      cur.tokens += (r.input_tokens ?? 0) + (r.output_tokens ?? 0);
      cur.credits += Number(r.credits ?? 0);
      map.set(key, cur);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].credits - a[1].credits).slice(0, 6);
  }, [runs]);

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <Helmet>
        <title>AI usage | DocTools</title>
        <meta name="description" content="Your AI credit spend, tokens used, and recent AI activity over the last 30 days." />
      </Helmet>

      <div>
        <h1 className="text-3xl font-bold">AI usage</h1>
        <p className="text-sm text-muted-foreground">Last 30 days of AI activity on your account.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Credit balance" value={balance == null ? "-" : balance.toLocaleString()} loading={loading} />
        <StatCard label="Runs" value={totals.total.toLocaleString()} loading={loading} />
        <StatCard label="Tokens" value={totals.tokens.toLocaleString()} loading={loading} />
        <StatCard label="Credits spent" value={totals.credits.toFixed(2)} loading={loading} />
      </div>

      <Card>
        <CardHeader><CardTitle>Daily activity</CardTitle></CardHeader>
        <CardContent>
          {loading ? <Skeleton className="h-24 w-full" /> : (
            <div className="space-y-1 text-sm">
              {byDay.length === 0 && <p className="text-muted-foreground">No activity yet.</p>}
              {byDay.map(([day, agg]) => (
                <div key={day} className="flex items-center justify-between border-b border-border/50 py-1.5">
                  <span className="font-mono text-xs">{day}</span>
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span>{agg.runs} runs</span>
                    <span>{agg.tokens.toLocaleString()} tokens</span>
                    <span>{agg.credits.toFixed(2)} credits</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>By model</CardTitle></CardHeader>
        <CardContent>
          {loading ? <Skeleton className="h-24 w-full" /> : (
            <div className="space-y-1 text-sm">
              {byModel.length === 0 && <p className="text-muted-foreground">No runs yet.</p>}
              {byModel.map(([model, agg]) => (
                <div key={model} className="flex items-center justify-between border-b border-border/50 py-1.5">
                  <span className="font-mono text-xs truncate max-w-[60%]">{model}</span>
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span>{agg.runs}</span>
                    <span>{agg.tokens.toLocaleString()} tok</span>
                    <span>{agg.credits.toFixed(2)} cr</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent runs</CardTitle></CardHeader>
        <CardContent>
          {loading ? <Skeleton className="h-40 w-full" /> : (
            <div className="space-y-1 text-sm">
              {runs.slice(0, 25).map((r) => (
                <div key={r.id} className="flex items-center justify-between border-b border-border/50 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge variant={r.status === "completed" ? "secondary" : r.status === "failed" ? "destructive" : "outline"}>
                      {r.status ?? "unknown"}
                    </Badge>
                    <span className="font-mono text-xs truncate">{r.operation ?? "chat"} | {r.model ?? "-"}</span>
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground">
                    <span>{(r.input_tokens ?? 0) + (r.output_tokens ?? 0)} tok</span>
                    <span>{Number(r.credits ?? 0).toFixed(2)} cr</span>
                    <span className="font-mono">{new Date(r.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
              {runs.length === 0 && <p className="text-muted-foreground">No runs yet.</p>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, loading }: { label: string; value: string; loading: boolean }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-xs uppercase text-muted-foreground">{label}</div>
        <div className="text-2xl font-semibold mt-1">{loading ? <Skeleton className="h-7 w-20" /> : value}</div>
      </CardContent>
    </Card>
  );
}
