import { useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { readAllRows } from "@/lib/accountExport";
import { eventTotals } from "@/lib/adminTotals";
import { BarChart3, RefreshCw, Play } from "lucide-react";

interface DailyRow {
  day: string; event_name: string; count: number;
  unique_users: number; unique_sessions: number;
}
interface EventRow {
  id: string; event_name: string; path: string | null;
  user_id: string | null; device: string | null; ts: string;
}
interface FunnelRow {
  id: string; name: string; steps: string[]; window_days: number;
}

export default function AdminAnalytics() {
  const [daily, setDaily] = useState<DailyRow[]>([]);
  const [totalsFailed, setTotalsFailed] = useState(false);
  const [live, setLive] = useState<EventRow[]>([]);
  const [funnels, setFunnels] = useState<FunnelRow[]>([]);
  const [rolling, setRolling] = useState(false);
  const [newFunnel, setNewFunnel] = useState({ name: "", steps: "" });

  async function load() {
    const [{ data: l }, { data: f }] = await Promise.all([
      supabase.from("analytics_events").select("id,event_name,path,user_id,device,ts").order("ts", { ascending: false }).limit(50),
      supabase.from("analytics_funnels").select("*").order("created_at", { ascending: false }),
    ]);
    try {
      // Totals are summed over every rollup row, not one capped response.
      const all = await readAllRows<DailyRow>("analytics_daily", (lo, hi) =>
        supabase.from("analytics_daily").select("day,event_name,count,unique_users,unique_sessions")
          .order("day", { ascending: false }).order("event_name", { ascending: true }).range(lo, hi),
      );
      setDaily(all);
      setTotalsFailed(false);
    } catch {
      setDaily([]);
      setTotalsFailed(true);
    }
    setLive((l as EventRow[]) ?? []);
    setFunnels(((f ?? []) as FunnelRow[]));
  }
  useEffect(() => { load(); }, []);

  async function runRollup() {
    setRolling(true);
    try {
      const { error } = await supabase.functions.invoke("analytics-rollup", { body: {} });
      if (error) throw error;
      toast.success("Rollup complete");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRolling(false);
    }
  }

  async function createFunnel() {
    const steps = newFunnel.steps.split(",").map(s => s.trim()).filter(Boolean);
    if (!newFunnel.name || steps.length < 2) {
      toast.error("Provide a name and at least 2 steps");
      return;
    }
    const { error } = await supabase.from("analytics_funnels").insert({
      name: newFunnel.name, steps, window_days: 7,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Funnel created");
    setNewFunnel({ name: "", steps: "" });
    await load();
  }

  const { events: totalEvents, userDays: totalUsers, topEvents } = useMemo(() => eventTotals(daily), [daily]);
  const shown = (n: number) => (totalsFailed ? "Unavailable" : n.toLocaleString());

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-heading flex items-center gap-2">
              <BarChart3 className="w-7 h-7 text-primary" /> Product Analytics
            </h1>
            <p className="text-muted-foreground">Events, funnels, and retention cohorts.</p>
          </div>
          <Button onClick={runRollup} disabled={rolling}>
            {rolling ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
            Run daily rollup
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card><CardHeader><CardTitle className="text-sm">Events (rolled up)</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{shown(totalEvents)}</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-sm">Daily unique users, summed</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{shown(totalUsers)}</CardContent></Card>
          <Card><CardHeader><CardTitle className="text-sm">Funnels defined</CardTitle></CardHeader>
            <CardContent className="text-2xl font-semibold">{funnels.length}</CardContent></Card>
        </div>

        <Tabs defaultValue="daily">
          <TabsList>
            <TabsTrigger value="daily">Daily</TabsTrigger>
            <TabsTrigger value="top">Top events</TabsTrigger>
            <TabsTrigger value="live">Live feed</TabsTrigger>
            <TabsTrigger value="funnels">Funnels</TabsTrigger>
          </TabsList>

          <TabsContent value="daily">
            <Card><CardContent className="pt-4">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Day</TableHead><TableHead>Event</TableHead>
                  <TableHead>Count</TableHead><TableHead>Users</TableHead><TableHead>Sessions</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {daily.slice(0, 200).map(r => (
                    <TableRow key={`${r.day}-${r.event_name}`}>
                      <TableCell>{r.day}</TableCell>
                      <TableCell><code className="text-xs">{r.event_name}</code></TableCell>
                      <TableCell>{r.count.toLocaleString()}</TableCell>
                      <TableCell>{r.unique_users}</TableCell>
                      <TableCell>{r.unique_sessions}</TableCell>
                    </TableRow>
                  ))}
                  {!daily.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No rollups yet | run the daily rollup.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="top">
            <Card><CardContent className="pt-4 space-y-2">
              {topEvents.map(([name, count]) => (
                <div key={name} className="flex items-center justify-between border-b py-2">
                  <code className="text-sm">{name}</code>
                  <Badge variant="secondary">{count.toLocaleString()}</Badge>
                </div>
              ))}
              {!topEvents.length && <p className="text-center text-muted-foreground py-8">No events yet.</p>}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="live">
            <Card><CardContent className="pt-4">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Time</TableHead><TableHead>Event</TableHead>
                  <TableHead>Path</TableHead><TableHead>Device</TableHead><TableHead>User</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {live.map(e => (
                    <TableRow key={e.id}>
                      <TableCell className="text-xs">{new Date(e.ts).toLocaleTimeString()}</TableCell>
                      <TableCell><code className="text-xs">{e.event_name}</code></TableCell>
                      <TableCell className="text-xs">{e.path ?? "-"}</TableCell>
                      <TableCell>{e.device ?? "-"}</TableCell>
                      <TableCell className="text-xs">{e.user_id ? e.user_id.slice(0, 8) : "anon"}</TableCell>
                    </TableRow>
                  ))}
                  {!live.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No events yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="funnels">
            <Card><CardHeader><CardTitle>Create funnel</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Input placeholder="Funnel name (e.g., Signup to Upgrade)"
                  value={newFunnel.name} onChange={e => setNewFunnel({ ...newFunnel, name: e.target.value })} />
                <Input placeholder="Steps (comma-separated event names)"
                  value={newFunnel.steps} onChange={e => setNewFunnel({ ...newFunnel, steps: e.target.value })} />
                <Button onClick={createFunnel}>Create funnel</Button>
              </CardContent></Card>

            <Card className="mt-4"><CardContent className="pt-4">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Name</TableHead><TableHead>Steps</TableHead><TableHead>Window</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {funnels.map(f => (
                    <TableRow key={f.id}>
                      <TableCell>{f.name}</TableCell>
                      <TableCell className="text-xs"><code>{(f.steps ?? []).join(" | ")}</code></TableCell>
                      <TableCell>{f.window_days}d</TableCell>
                    </TableRow>
                  ))}
                  {!funnels.length && <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-8">No funnels defined.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent></Card>
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
}
