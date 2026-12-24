import { useEffect, useMemo, useState } from "react";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { RefreshCw } from "lucide-react";

type Run = {
  id: string;
  tool_id: string | null;
  model: string | null;
  status: string;
  tokens_in: number | null;
  tokens_out: number | null;
  cost_credits: number | null;
  duration_ms: number | null;
  error: string | null;
  input: any;
  created_at: string;
};

const RANGES = { "1h": 1, "24h": 24, "7d": 24 * 7, "30d": 24 * 30 } as const;
type RangeKey = keyof typeof RANGES;

function since(hours: number) {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

export default function AdminAiObservability() {
  const [range, setRange] = useState<RangeKey>("24h");
  const [loading, setLoading] = useState(true);
  const [runs, setRuns] = useState<Run[]>([]);
  const [agentRuns, setAgentRuns] = useState<any[]>([]);
  const [cacheStats, setCacheStats] = useState<{ hits: number; entries: number }>({ hits: 0, entries: 0 });
  const [moderation, setModeration] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);

  async function load() {
    setLoading(true);
    const from = since(RANGES[range]);
    // Figures are computed over every run and cache entry in the range, read in pages.
    const allOrEmpty = async <T,>(list: string, page: (lo: number, hi: number) => any): Promise<{ data: T[] }> => {
      try { return { data: await readAllRows<T>(list, page) }; } catch { return { data: [] }; }
    };
    const [r1, r2, r3, r4, r5] = await Promise.all([
      allOrEmpty<Run>("ai_runs", (lo, hi) => supabase.from("ai_runs").select("id,tool_id,model,status,tokens_in,tokens_out,cost_credits,duration_ms,error,input,created_at").gte("created_at", from).order("created_at", { ascending: false }).order("id", { ascending: true }).range(lo, hi)),
      supabase.from("ai_agent_runs").select("id,agent_id,status,steps_used,tokens_in,tokens_out,cost_credits,duration_ms,error,created_at").gte("created_at", from).order("created_at", { ascending: false }).limit(500),
      allOrEmpty<{ hit_count: number | null }>("ai_response_cache", (lo, hi) => supabase.from("ai_response_cache").select("hit_count").gte("last_hit_at", from).order("cache_key", { ascending: true }).range(lo, hi)),
      supabase.from("ai_moderation_events").select("id,tool_slug,reason,matched_rule,severity,created_at").gte("created_at", from).order("created_at", { ascending: false }).limit(200),
      supabase.from("ai_budget_usage").select("tenant_id,tool_slug,usage_date,credits_used,requests_count").gte("usage_date", from.slice(0, 10)).order("usage_date", { ascending: false }).limit(500),
    ]);
    setRuns((r1.data as Run[]) ?? []);
    setAgentRuns(r2.data ?? []);
    const cacheRows = r3.data ?? [];
    setCacheStats({
      hits: cacheRows.reduce((s: number, r: any) => s + (r.hit_count ?? 0), 0),
      entries: cacheRows.length,
    });
    setModeration(r4.data ?? []);
    setBudgets(r5.data ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [range]);

  const kpis = useMemo(() => {
    const total = runs.length;
    const errors = runs.filter((r) => r.status === "error" || r.error).length;
    const tokIn = runs.reduce((s, r) => s + (r.tokens_in ?? 0), 0);
    const tokOut = runs.reduce((s, r) => s + (r.tokens_out ?? 0), 0);
    const credits = runs.reduce((s, r) => s + Number(r.cost_credits ?? 0), 0);
    const dur = runs.filter((r) => r.duration_ms != null).map((r) => r.duration_ms as number).sort((a, b) => a - b);
    const p = (q: number) => (dur.length ? dur[Math.min(dur.length - 1, Math.floor(q * dur.length))] : 0);
    return {
      total,
      errorRate: total ? errors / total : 0,
      tokensIn: tokIn,
      tokensOut: tokOut,
      credits,
      p50: p(0.5),
      p95: p(0.95),
      p99: p(0.99),
    };
  }, [runs]);

  const byModel = useMemo(() => {
    const m = new Map<string, { runs: number; tokens: number; credits: number; errors: number }>();
    for (const r of runs) {
      const k = r.model ?? "unknown";
      const cur = m.get(k) ?? { runs: 0, tokens: 0, credits: 0, errors: 0 };
      cur.runs++;
      cur.tokens += (r.tokens_in ?? 0) + (r.tokens_out ?? 0);
      cur.credits += Number(r.cost_credits ?? 0);
      if (r.status === "error" || r.error) cur.errors++;
      m.set(k, cur);
    }
    return [...m.entries()].sort((a, b) => b[1].runs - a[1].runs);
  }, [runs]);

  const cacheHits = runs.filter((r) => r.input?.cache_hit || r.input?.cached).length;
  const cacheRate = runs.length ? cacheHits / runs.length : 0;

  return (
    <div className="container mx-auto max-w-7xl p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">AI Observability</h1>
          <p className="text-muted-foreground text-sm">Unified traces, cost, latency, cache and safety metrics across the AI platform.</p>
        </div>
        <div className="flex gap-2">
          <Select value={range} onValueChange={(v) => setRange(v as RangeKey)}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.keys(RANGES).map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" aria-label="Refresh AI observability" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Kpi label="Runs" value={kpis.total.toLocaleString()} />
        <Kpi label="Error rate" value={`${(kpis.errorRate * 100).toFixed(2)}%`} tone={kpis.errorRate > 0.05 ? "bad" : "good"} />
        <Kpi label="Credits spent" value={kpis.credits.toFixed(2)} />
        <Kpi label="Tokens (in/out)" value={`${kpis.tokensIn.toLocaleString()} / ${kpis.tokensOut.toLocaleString()}`} />
        <Kpi label="Latency p50" value={`${kpis.p50} ms`} />
        <Kpi label="Latency p95" value={`${kpis.p95} ms`} tone={kpis.p95 > 5000 ? "bad" : "good"} />
        <Kpi label="Latency p99" value={`${kpis.p99} ms`} />
        <Kpi label="Cache hit rate" value={`${(cacheRate * 100).toFixed(1)}%`} sub={`${cacheStats.hits} lifetime hits`} />
      </div>

      <Card>
        <CardHeader><CardTitle>By model</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Model</TableHead><TableHead className="text-right">Runs</TableHead>
              <TableHead className="text-right">Errors</TableHead><TableHead className="text-right">Tokens</TableHead>
              <TableHead className="text-right">Credits</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {byModel.map(([model, s]) => (
                <TableRow key={model}>
                  <TableCell className="font-mono text-xs">{model}</TableCell>
                  <TableCell className="text-right">{s.runs}</TableCell>
                  <TableCell className="text-right">{s.errors}</TableCell>
                  <TableCell className="text-right">{s.tokens.toLocaleString()}</TableCell>
                  <TableCell className="text-right">{s.credits.toFixed(2)}</TableCell>
                </TableRow>
              ))}
              {byModel.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No runs in window</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Recent moderation events</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Tool</TableHead><TableHead>Rule</TableHead><TableHead>Sev</TableHead><TableHead>When</TableHead></TableRow></TableHeader>
              <TableBody>
                {moderation.slice(0, 10).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs">{m.tool_slug}</TableCell>
                    <TableCell className="text-xs">{m.matched_rule || m.reason}</TableCell>
                    <TableCell><Badge variant={m.severity === "high" ? "destructive" : "secondary"}>{m.severity}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
                {moderation.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Clean</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Agent runs</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Status</TableHead><TableHead className="text-right">Steps</TableHead><TableHead className="text-right">Tokens</TableHead><TableHead className="text-right">Credits</TableHead></TableRow></TableHeader>
              <TableBody>
                {agentRuns.slice(0, 10).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell><Badge variant={r.status === "error" ? "destructive" : "outline"}>{r.status}</Badge></TableCell>
                    <TableCell className="text-right">{r.steps_used ?? 0}</TableCell>
                    <TableCell className="text-right">{((r.tokens_in ?? 0) + (r.tokens_out ?? 0)).toLocaleString()}</TableCell>
                    <TableCell className="text-right">{Number(r.cost_credits ?? 0).toFixed(2)}</TableCell>
                  </TableRow>
                ))}
                {agentRuns.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No agent runs</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Tenant budget usage</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Tenant</TableHead><TableHead>Tool</TableHead><TableHead className="text-right">Requests</TableHead><TableHead className="text-right">Credits</TableHead></TableRow></TableHeader>
            <TableBody>
              {budgets.slice(0, 20).map((b, i) => (
                <TableRow key={i}>
                  <TableCell className="text-xs">{b.usage_date}</TableCell>
                  <TableCell className="font-mono text-xs">{b.tenant_id?.slice(0, 8) ?? "-"}</TableCell>
                  <TableCell className="font-mono text-xs">{b.tool_slug ?? "*"}</TableCell>
                  <TableCell className="text-right">{b.requests_count}</TableCell>
                  <TableCell className="text-right">{b.credits_used}</TableCell>
                </TableRow>
              ))}
              {budgets.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No budget consumption</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className={`text-2xl font-semibold mt-1 ${tone === "bad" ? "text-destructive" : ""}`}>{value}</div>
        {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
      </CardContent>
    </Card>
  );
}
