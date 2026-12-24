// Wave T | /admin/ai/costs - Agent-run cost breakdown per tenant (workspace).
// Aggregates ai_runs by workspace over a selectable time window, showing
// spend in credits, token totals, and per-model split.
import { useEffect, useMemo, useState } from "react";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { csvCell } from "@/tools/shared/csv";

type Run = {
  workspace_id: string | null;
  user_id: string;
  model: string;
  cost_credits: number | null;
  tokens_in: number | null;
  tokens_out: number | null;
  duration_ms: number | null;
  status: string;
  created_at: string;
};

type Workspace = { id: string; name: string | null };

type Bucket = {
  workspace_id: string;
  name: string;
  runs: number;
  credits: number;
  tokens_in: number;
  tokens_out: number;
  errors: number;
  models: Record<string, { runs: number; credits: number }>;
};

const WINDOWS: Record<string, number> = { "24h": 1, "7d": 7, "30d": 30 };

export default function AdminAiCosts() {
  const [rows, setRows] = useState<Run[]>([]);
  const [workspaces, setWorkspaces] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [win, setWin] = useState<keyof typeof WINDOWS>("7d");

  const load = async () => {
    setLoading(true);
    const since = new Date(Date.now() - WINDOWS[win] * 24 * 60 * 60 * 1000).toISOString();
    // Every run in the window is read in pages, so tenant totals are complete.
    let runs: Run[] = [];
    try {
      runs = await readAllRows<Run>("ai_runs", (lo, hi) =>
        (supabase as any)
          .from("ai_runs")
          .select("workspace_id, user_id, model, cost_credits, tokens_in, tokens_out, duration_ms, status, created_at")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(lo, hi),
      );
    } catch (e) {
      toast.error(`Totals unavailable: ${(e as Error).message}`);
    }
    const { data: ws } = await supabase.from("workspaces").select("id, name");
    setRows(runs);
    const map: Record<string, string> = {};
    for (const w of (ws as Workspace[]) ?? []) map[w.id] = w.name ?? w.id.slice(0, 8);
    setWorkspaces(map);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [win]);

  const buckets = useMemo<Bucket[]>(() => {
    const acc = new Map<string, Bucket>();
    for (const r of rows) {
      const key = r.workspace_id ?? "__none__";
      let b = acc.get(key);
      if (!b) {
        b = {
          workspace_id: key,
          name: r.workspace_id ? (workspaces[r.workspace_id] ?? r.workspace_id.slice(0, 8)) : "No workspace",
          runs: 0, credits: 0, tokens_in: 0, tokens_out: 0, errors: 0, models: {},
        };
        acc.set(key, b);
      }
      b.runs += 1;
      b.credits += Number(r.cost_credits ?? 0);
      b.tokens_in += Number(r.tokens_in ?? 0);
      b.tokens_out += Number(r.tokens_out ?? 0);
      if (r.status && r.status !== "success" && r.status !== "ok") b.errors += 1;
      const m = b.models[r.model] ?? { runs: 0, credits: 0 };
      m.runs += 1;
      m.credits += Number(r.cost_credits ?? 0);
      b.models[r.model] = m;
    }
    return [...acc.values()].sort((a, b) => b.credits - a.credits);
  }, [rows, workspaces]);

  const totals = useMemo(() => buckets.reduce(
    (acc, b) => ({
      runs: acc.runs + b.runs,
      credits: acc.credits + b.credits,
      tokens_in: acc.tokens_in + b.tokens_in,
      tokens_out: acc.tokens_out + b.tokens_out,
      errors: acc.errors + b.errors,
    }),
    { runs: 0, credits: 0, tokens_in: 0, tokens_out: 0, errors: 0 },
  ), [buckets]);

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">AI Costs by Tenant</h1>
        <p className="text-muted-foreground">
          Rolling cost breakdown across workspaces, aggregated from ai_runs.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <Select value={win} onValueChange={(v) => setWin(v as keyof typeof WINDOWS)}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="24h">Last 24 hours</SelectItem>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={load}>Refresh</Button>
        <Button
          variant="outline"
          disabled={buckets.length === 0}
          onClick={() => {
            const header = ["workspace_id", "name", "runs", "credits", "tokens_in", "tokens_out", "errors", "top_models"];
            const lines = [header.map(csvCell).join(",")];
            for (const b of buckets) {
              const topModels = Object.entries(b.models)
                .sort((a, z) => z[1].credits - a[1].credits)
                .map(([m, v]) => `${m}:${v.runs}:${v.credits.toFixed(2)}`)
                .join("|");
              lines.push([b.workspace_id, b.name, b.runs, b.credits.toFixed(4), b.tokens_in, b.tokens_out, b.errors, topModels].map((value) => csvCell(String(value))).join(","));
            }
            const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `ai-costs-${win}-${new Date().toISOString().slice(0, 10)}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            toast.success(`Exported ${buckets.length} tenants`);
          }}
        >
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Runs" value={totals.runs.toLocaleString()} />
        <StatCard label="Credits" value={totals.credits.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
        <StatCard label="Tokens in" value={totals.tokens_in.toLocaleString()} />
        <StatCard label="Tokens out" value={totals.tokens_out.toLocaleString()} />
        <StatCard label="Errors" value={totals.errors.toLocaleString()} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tenants ({buckets.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : buckets.length === 0 ? (
            <p className="text-muted-foreground">No runs in the selected window.</p>
          ) : (
            <div className="space-y-3">
              {buckets.map((b) => {
                const models = Object.entries(b.models).sort((a, z) => z[1].credits - a[1].credits);
                return (
                  <div key={b.workspace_id} className="border rounded-lg p-4">
                    <div className="flex flex-wrap items-center gap-3 justify-between">
                      <div>
                        <div className="font-semibold">{b.name}</div>
                        <div className="text-xs text-muted-foreground font-mono">{b.workspace_id}</div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="secondary">{b.runs} runs</Badge>
                        <Badge>{b.credits.toFixed(2)} credits</Badge>
                        <Badge variant="outline">{b.tokens_in.toLocaleString()} in</Badge>
                        <Badge variant="outline">{b.tokens_out.toLocaleString()} out</Badge>
                        {b.errors > 0 && <Badge variant="destructive">{b.errors} errors</Badge>}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {models.map(([m, v]) => (
                        <div key={m} className="text-xs bg-muted rounded px-2 py-1">
                          <span className="font-mono">{m}</span>
                          <span className="text-muted-foreground"> | {v.runs} runs | {v.credits.toFixed(2)}c</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}
