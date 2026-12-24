import { useEffect, useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DollarSign, TrendingUp, AlertTriangle, RefreshCw } from "lucide-react";

interface CostRow {
  date: string;
  tenant_id: string | null;
  ai_cost_usd: number;
  execution_cost_usd: number;
  storage_cost_usd: number;
  storage_gb: number;
  total_usd: number;
  run_count: number;
  execution_count: number;
}
interface Budget {
  id: string;
  tenant_id: string | null;
  name: string;
  monthly_usd: number;
  alert_thresholds: number[];
  active: boolean;
}
interface Alert {
  id: string;
  budget_id: string;
  threshold_pct: number;
  period_month: string;
  usd_spent: number;
  usd_budget: number;
  fired_at: string;
}
interface Forecast {
  metric: string;
  tenant_id: string | null;
  projected_30d: number;
  projected_60d: number;
  projected_90d: number;
  slope_per_day: number;
  computed_at: string;
}

export default function AdminFinOps() {
  const [rows, setRows] = useState<CostRow[]>([]);
  const [last30, setLast30] = useState<CostRow[] | null>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [forecasts, setForecasts] = useState<Forecast[]>([]);
  const [running, setRunning] = useState(false);
  const [newBudget, setNewBudget] = useState({ name: "", monthly_usd: 100 });

  async function load() {
    const [c, b, a, f] = await Promise.all([
      (supabase as any).from("tenant_cost_daily").select("*").order("date", { ascending: false }).limit(60),
      (supabase as any).from("finops_budgets").select("*").order("created_at", { ascending: false }),
      (supabase as any).from("finops_budget_alerts").select("*").order("fired_at", { ascending: false }).limit(50),
      (supabase as any).from("capacity_forecasts").select("*").order("computed_at", { ascending: false }).limit(20),
    ]);
    setRows(c.data ?? []);
    // 30-day cards: every cost record dated in the last 30 days, not the first 30 rows.
    const from30 = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
    try {
      setLast30(await readAllRows<CostRow>("tenant_cost_daily", (lo, hi) =>
        (supabase as any).from("tenant_cost_daily").select("*").gte("date", from30)
          .order("date", { ascending: false }).order("id", { ascending: true }).range(lo, hi)));
    } catch {
      setLast30(null);
    }
    setBudgets(b.data ?? []);
    setAlerts(a.data ?? []);
    setForecasts(f.data ?? []);
  }

  useEffect(() => { load(); }, []);

  const sum30 = (key: keyof CostRow) =>
    last30 ? `$${last30.reduce((s, r) => s + Number(r[key] ?? 0), 0).toFixed(2)}` : "Unavailable";
  const mtdTotal = sum30("total_usd");
  const aiTotal = sum30("ai_cost_usd");
  const execTotal = sum30("execution_cost_usd");
  const storageTotal = sum30("storage_cost_usd");

  async function runRollup() {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("finops-rollup", { body: {} });
      if (error) throw error;
      toast.success(`Rolled up ${(data as any)?.days?.length ?? 0} day(s)`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Rollup failed");
    } finally {
      setRunning(false);
    }
  }

  async function createBudget() {
    if (!newBudget.name || !newBudget.monthly_usd) return;
    const { error } = await (supabase as any).from("finops_budgets").insert({
      name: newBudget.name,
      monthly_usd: newBudget.monthly_usd,
      alert_thresholds: [50, 80, 100],
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Budget created");
      setNewBudget({ name: "", monthly_usd: 100 });
      load();
    }
  }

  async function toggleBudget(b: Budget) {
    await (supabase as any).from("finops_budgets").update({ active: !b.active }).eq("id", b.id);
    load();
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-8">
        <div className="container max-w-6xl space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-3xl font-bold">FinOps & Capacity</h1>
              <p className="text-sm text-muted-foreground">
                Cost attribution, budget alerts, and 90-day capacity forecasts.
              </p>
            </div>
            <Button onClick={runRollup} disabled={running} variant="outline">
              <RefreshCw className={`h-4 w-4 mr-2 ${running ? "animate-spin" : ""}`} />
              Run rollup
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">30d total</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{mtdTotal}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">AI (30d)</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{aiTotal}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Execution (30d)</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{execTotal}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Storage (30d)</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{storageTotal}</div></CardContent>
            </Card>
          </div>

          <Tabs defaultValue="daily">
            <TabsList>
              <TabsTrigger value="daily"><DollarSign className="h-4 w-4 mr-2" />Daily costs</TabsTrigger>
              <TabsTrigger value="budgets"><AlertTriangle className="h-4 w-4 mr-2" />Budgets</TabsTrigger>
              <TabsTrigger value="forecasts"><TrendingUp className="h-4 w-4 mr-2" />Forecasts</TabsTrigger>
              <TabsTrigger value="alerts">Alerts</TabsTrigger>
            </TabsList>

            <TabsContent value="daily">
              <Card>
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Tenant</TableHead>
                        <TableHead className="text-right">AI</TableHead>
                        <TableHead className="text-right">Exec</TableHead>
                        <TableHead className="text-right">Storage</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Runs</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.slice(0, 30).map((r, i) => (
                        <TableRow key={i}>
                          <TableCell>{r.date}</TableCell>
                          <TableCell className="font-mono text-xs">{r.tenant_id ? r.tenant_id.slice(0, 8) : "global"}</TableCell>
                          <TableCell className="text-right">${Number(r.ai_cost_usd).toFixed(4)}</TableCell>
                          <TableCell className="text-right">${Number(r.execution_cost_usd).toFixed(4)}</TableCell>
                          <TableCell className="text-right">${Number(r.storage_cost_usd).toFixed(4)}</TableCell>
                          <TableCell className="text-right font-medium">${Number(r.total_usd).toFixed(4)}</TableCell>
                          <TableCell className="text-right">{r.run_count + r.execution_count}</TableCell>
                        </TableRow>
                      ))}
                      {rows.length === 0 && (
                        <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">No rollups yet. Click Run rollup.</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="budgets">
              <Card>
                <CardHeader><CardTitle>Create budget</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="bname">Name</Label>
                      <Input id="bname" value={newBudget.name} onChange={(e) => setNewBudget({ ...newBudget, name: e.target.value })} placeholder="Platform monthly" />
                    </div>
                    <div>
                      <Label htmlFor="bmax">Monthly USD</Label>
                      <Input id="bmax" type="number" value={newBudget.monthly_usd} onChange={(e) => setNewBudget({ ...newBudget, monthly_usd: Number(e.target.value) })} />
                    </div>
                    <div className="flex items-end"><Button onClick={createBudget}>Create</Button></div>
                  </div>
                </CardContent>
              </Card>
              <Card className="mt-4">
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Monthly</TableHead><TableHead>Thresholds</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
                    <TableBody>
                      {budgets.map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-medium">{b.name}</TableCell>
                          <TableCell>${Number(b.monthly_usd).toFixed(2)}</TableCell>
                          <TableCell className="font-mono text-xs">{b.alert_thresholds.join(", ")}%</TableCell>
                          <TableCell><Badge variant={b.active ? "default" : "secondary"}>{b.active ? "active" : "paused"}</Badge></TableCell>
                          <TableCell><Button variant="ghost" size="sm" onClick={() => toggleBudget(b)}>{b.active ? "Pause" : "Resume"}</Button></TableCell>
                        </TableRow>
                      ))}
                      {budgets.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No budgets defined.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="forecasts">
              <Card>
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader><TableRow><TableHead>Metric</TableHead><TableHead>Tenant</TableHead><TableHead className="text-right">Slope/day</TableHead><TableHead className="text-right">30d</TableHead><TableHead className="text-right">60d</TableHead><TableHead className="text-right">90d</TableHead><TableHead>Computed</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {forecasts.map((f, i) => (
                        <TableRow key={i}>
                          <TableCell>{f.metric}</TableCell>
                          <TableCell className="font-mono text-xs">{f.tenant_id ? f.tenant_id.slice(0, 8) : "global"}</TableCell>
                          <TableCell className="text-right">${Number(f.slope_per_day).toFixed(4)}</TableCell>
                          <TableCell className="text-right">${Number(f.projected_30d).toFixed(2)}</TableCell>
                          <TableCell className="text-right">${Number(f.projected_60d).toFixed(2)}</TableCell>
                          <TableCell className="text-right">${Number(f.projected_90d).toFixed(2)}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{new Date(f.computed_at).toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                      {forecasts.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Need 3+ days of rollups before forecasts appear.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="alerts">
              <Card>
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader><TableRow><TableHead>Fired</TableHead><TableHead>Period</TableHead><TableHead>Threshold</TableHead><TableHead className="text-right">Spent</TableHead><TableHead className="text-right">Budget</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {alerts.map((a) => (
                        <TableRow key={a.id}>
                          <TableCell className="text-xs">{new Date(a.fired_at).toLocaleString()}</TableCell>
                          <TableCell>{a.period_month}</TableCell>
                          <TableCell><Badge variant={a.threshold_pct >= 100 ? "destructive" : "secondary"}>{a.threshold_pct}%</Badge></TableCell>
                          <TableCell className="text-right">${Number(a.usd_spent).toFixed(2)}</TableCell>
                          <TableCell className="text-right">${Number(a.usd_budget).toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                      {alerts.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No alerts fired.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
      <Footer />
    </div>
  );
}
