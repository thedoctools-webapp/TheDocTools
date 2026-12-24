import { useEffect, useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Gauge, RefreshCw } from "lucide-react";

interface DailyRow {
  date: string; path: string; metric: string; device: string | null;
  sample_count: number; p50: number; p75: number; p95: number;
  good_pct: number; poor_pct: number;
}
interface EventRow {
  id: string; metric: string; value: number; rating: string | null;
  path: string; device: string | null; created_at: string;
}

const METRICS = ["LCP", "CLS", "INP", "FCP", "TTFB"] as const;

function fmt(metric: string, v: number | null | undefined): string {
  if (v == null) return "-";
  if (metric === "CLS") return v.toFixed(3);
  return `${Math.round(v)}ms`;
}

function ratingColor(pct: number): "default" | "secondary" | "destructive" {
  if (pct >= 75) return "default";
  if (pct >= 50) return "secondary";
  return "destructive";
}

export default function AdminWebVitals() {
  const [daily, setDaily] = useState<DailyRow[]>([]);
  const [windowRows, setWindowRows] = useState<DailyRow[] | null>([]);
  const [live, setLive] = useState<EventRow[]>([]);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState("summary");

  async function load() {
    const [d, l] = await Promise.all([
      (supabase as any).from("web_vitals_daily").select("*").order("date", { ascending: false }).limit(200),
      (supabase as any).from("web_vitals_events").select("id, metric, value, rating, path, device, created_at").order("created_at", { ascending: false }).limit(50),
    ]);
    setDaily(d.data ?? []);
    // Summary cards: every daily record of the last 30 days, read in pages.
    const from30 = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
    try {
      setWindowRows(await readAllRows<DailyRow>("web_vitals_daily", (lo, hi) =>
        (supabase as any).from("web_vitals_daily").select("metric, sample_count, p75, good_pct").gte("date", from30)
          .order("date", { ascending: false }).order("id", { ascending: true }).range(lo, hi)));
    } catch {
      setWindowRows(null);
    }
    setLive(l.data ?? []);
  }

  useEffect(() => { load(); }, []);

  async function runRollup() {
    setRunning(true);
    try {
      const { error } = await supabase.functions.invoke("web-vitals-rollup", { body: {} });
      if (error) throw error;
      toast.success("Rollup complete");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Rollup failed");
    } finally { setRunning(false); }
  }

  // Per-metric summary over the last 30 days, weighted by sample count
  const summary = METRICS.map((m) => {
    const rows = (windowRows ?? []).filter((r) => r.metric === m);
    const totalSamples = rows.reduce((s, r) => s + r.sample_count, 0);
    const weighted = rows.reduce((s, r) => s + r.p75 * r.sample_count, 0);
    const p75 = totalSamples > 0 ? weighted / totalSamples : 0;
    const goodPct = totalSamples > 0
      ? rows.reduce((s, r) => s + (r.good_pct * r.sample_count), 0) / totalSamples
      : 0;
    return { metric: m, p75, goodPct, samples: totalSamples };
  });

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-8">
        <div className="container max-w-6xl space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-3xl font-bold flex items-center gap-2">
                <Gauge className="h-6 w-6" /> Real User Monitoring
              </h1>
              <p className="text-sm text-muted-foreground">
                Core Web Vitals collected from real visitors. Rollups run daily.
              </p>
            </div>
            <Button variant="outline" onClick={runRollup} disabled={running}>
              <RefreshCw className={`h-4 w-4 mr-2 ${running ? "animate-spin" : ""}`} />
              Run rollup
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-5">
            {summary.map((s) => (
              <Card key={s.metric}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">{s.metric} p75 (30d)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{windowRows === null ? "Unavailable" : fmt(s.metric, s.p75)}</div>
                  <Badge variant={ratingColor(s.goodPct)} className="mt-2 text-xs">
                    {s.goodPct.toFixed(0)}% good
                  </Badge>
                  <p className="text-xs text-muted-foreground mt-1">{s.samples.toLocaleString()} samples</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="summary">By path</TabsTrigger>
              <TabsTrigger value="daily">Daily history</TabsTrigger>
              <TabsTrigger value="live">Recent events</TabsTrigger>
            </TabsList>

            <TabsContent value="summary">
              <Card>
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Path</TableHead>
                        <TableHead>Metric</TableHead>
                        <TableHead>Device</TableHead>
                        <TableHead className="text-right">p75</TableHead>
                        <TableHead className="text-right">p95</TableHead>
                        <TableHead className="text-right">Good %</TableHead>
                        <TableHead className="text-right">Samples</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {daily.slice(0, 100).map((r, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-xs">{r.path}</TableCell>
                          <TableCell>{r.metric}</TableCell>
                          <TableCell>{r.device ?? "-"}</TableCell>
                          <TableCell className="text-right">{fmt(r.metric, r.p75)}</TableCell>
                          <TableCell className="text-right">{fmt(r.metric, r.p95)}</TableCell>
                          <TableCell className="text-right">
                            <Badge variant={ratingColor(r.good_pct)}>{r.good_pct.toFixed(0)}%</Badge>
                          </TableCell>
                          <TableCell className="text-right">{r.sample_count}</TableCell>
                        </TableRow>
                      ))}
                      {daily.length === 0 && (
                        <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">
                          No rollups yet. Visitors need to load the site and the daily rollup must run.
                        </TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="daily">
              <Card>
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>Date</TableHead><TableHead>Path</TableHead><TableHead>Metric</TableHead>
                      <TableHead className="text-right">p50</TableHead><TableHead className="text-right">p75</TableHead><TableHead className="text-right">p95</TableHead>
                      <TableHead className="text-right">Samples</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {daily.map((r, i) => (
                        <TableRow key={i}>
                          <TableCell>{r.date}</TableCell>
                          <TableCell className="font-mono text-xs">{r.path}</TableCell>
                          <TableCell>{r.metric}</TableCell>
                          <TableCell className="text-right">{fmt(r.metric, r.p50)}</TableCell>
                          <TableCell className="text-right">{fmt(r.metric, r.p75)}</TableCell>
                          <TableCell className="text-right">{fmt(r.metric, r.p95)}</TableCell>
                          <TableCell className="text-right">{r.sample_count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="live">
              <Card>
                <CardContent className="pt-6">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>Time</TableHead><TableHead>Metric</TableHead><TableHead className="text-right">Value</TableHead>
                      <TableHead>Rating</TableHead><TableHead>Path</TableHead><TableHead>Device</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {live.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell className="text-xs">{new Date(e.created_at).toLocaleTimeString()}</TableCell>
                          <TableCell>{e.metric}</TableCell>
                          <TableCell className="text-right">{fmt(e.metric, e.value)}</TableCell>
                          <TableCell>
                            {e.rating && <Badge variant={e.rating === "good" ? "default" : e.rating === "poor" ? "destructive" : "secondary"}>{e.rating}</Badge>}
                          </TableCell>
                          <TableCell className="font-mono text-xs">{e.path}</TableCell>
                          <TableCell>{e.device ?? "-"}</TableCell>
                        </TableRow>
                      ))}
                      {live.length === 0 && (
                        <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">
                          No events yet.
                        </TableCell></TableRow>
                      )}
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
