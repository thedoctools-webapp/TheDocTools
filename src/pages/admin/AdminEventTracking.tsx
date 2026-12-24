import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";

interface EventDef {
  id: string; name: string; version: number; description: string | null;
  event_type: string; status: string; data_classification: string;
  retention_days: number; owner: string | null; required_properties: string[];
}
interface EventRow {
  id: string; name: string; event_type: string; source: string;
  user_id: string | null; session_id: string | null; occurred_at: string;
  properties: Record<string, unknown>;
}
interface DlqRow {
  id: string; event_name: string | null; reason: string;
  errors: unknown; created_at: string;
}
interface GoalRow {
  id: string; key: string; name: string; goal_type: string;
  trigger_event: string; status: string; conversion_window_hours: number;
}
interface MetricRow {
  id: string; key: string; name: string; aggregation: string;
  source_event: string | null; status: string; owner: string | null;
}
interface SessionRow {
  session_id: string; user_id: string | null; started_at: string;
  event_count: number; device: string | null; country: string | null;
  entry_path: string | null; exit_path: string | null;
}

export default function AdminEventTracking() {
  const { toast } = useToast();
  const [defs, setDefs] = useState<EventDef[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [dlq, setDlq] = useState<DlqRow[]>([]);
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [metrics, setMetrics] = useState<MetricRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [dayCounts, setDayCounts] = useState<{ accepted: number; rejected: number } | null>(null);

  async function load() {
    setLoading(true);
    const dayAgo = new Date(Date.now() - 864e5).toISOString();
    const [d, e, q, g, m, s, okCount, badCount] = await Promise.all([
      supabase.from("track_event_defs").select("*").order("name"),
      supabase.from("track_events").select("id,name,event_type,source,user_id,session_id,occurred_at,properties").order("occurred_at", { ascending: false }).limit(100),
      supabase.from("track_event_dlq").select("id,event_name,reason,errors,created_at").order("created_at", { ascending: false }).limit(50),
      supabase.from("track_goals").select("id,key,name,goal_type,trigger_event,status,conversion_window_hours").order("key"),
      supabase.from("track_metric_defs").select("id,key,name,aggregation,source_event,status,owner").order("key"),
      supabase.from("track_sessions").select("session_id,user_id,started_at,event_count,device,country,entry_path,exit_path").order("started_at", { ascending: false }).limit(50),
      // Exact 24-hour counts for the rejection rate, not the two short lists above.
      supabase.from("track_events").select("id", { count: "exact", head: true }).gte("occurred_at", dayAgo),
      supabase.from("track_event_dlq").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
    ]);
    setDayCounts(okCount.error || badCount.error ? null : { accepted: okCount.count ?? 0, rejected: badCount.count ?? 0 });
    setDefs((d.data as EventDef[]) ?? []);
    setEvents((e.data as EventRow[]) ?? []);
    setDlq((q.data as DlqRow[]) ?? []);
    setGoals((g.data as GoalRow[]) ?? []);
    setMetrics((m.data as MetricRow[]) ?? []);
    setSessions((s.data as SessionRow[]) ?? []);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  const health = useMemo(() => {
    const total = dayCounts ? dayCounts.accepted + dayCounts.rejected : 0;
    const rejectRate = !dayCounts ? null : total > 0 ? (dayCounts.rejected / total) * 100 : 0;
    const freshest = events[0]?.occurred_at ? new Date(events[0].occurred_at) : null;
    const lagMinutes = freshest ? Math.max(0, Math.round((Date.now() - freshest.getTime()) / 60000)) : null;
    return { rejectRate, lagMinutes, active: defs.filter((d) => d.status === "active").length };
  }, [events, dayCounts, defs]);

  async function setStatus(def: EventDef, status: string) {
    const { error } = await supabase.from("track_event_defs").update({ status }).eq("id", def.id);
    if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: `${def.name} is now ${status}` });
    void load();
  }

  const filteredDefs = defs.filter((d) =>
    !filter || d.name.includes(filter.toLowerCase()) || d.event_type.includes(filter.toLowerCase()));
  const filteredEvents = events.filter((e) => !filter || e.name.includes(filter.toLowerCase()));

  return (
    <main className="container mx-auto px-4 py-8 space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-3xl font-bold">Event Tracking Platform</h1>
        <p className="text-muted-foreground">
          Registry, ingestion health, sessions, goals and metric definitions for every measured action.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Active event types</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{health.active}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Rejection rate (24 hours)</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{health.rejectRate === null ? "Unavailable" : `${health.rejectRate.toFixed(1)}%`}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Data freshness</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">
            {health.lagMinutes === null ? "no data" : `${health.lagMinutes} min`}
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2">
        <Input placeholder="Filter by event name or type" value={filter} onChange={(ev) => setFilter(ev.target.value)} />
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          {loading ? "Loading" : "Refresh"}
        </Button>
      </div>

      <Tabs defaultValue="registry">
        <TabsList className="flex-wrap">
          <TabsTrigger value="registry">Registry</TabsTrigger>
          <TabsTrigger value="stream">Live stream</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="goals">Goals</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="dlq">Dead letter</TabsTrigger>
        </TabsList>

        <TabsContent value="registry">
          <Card><CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Event</TableHead><TableHead>Type</TableHead><TableHead>v</TableHead>
                <TableHead>Class</TableHead><TableHead>Retention</TableHead>
                <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {filteredDefs.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-mono text-xs">
                      {d.name}
                      {d.required_properties.length > 0 && (
                        <span className="block text-muted-foreground">requires: {d.required_properties.join(", ")}</span>
                      )}
                    </TableCell>
                    <TableCell><Badge variant="outline">{d.event_type}</Badge></TableCell>
                    <TableCell>{d.version}</TableCell>
                    <TableCell className="text-xs">{d.data_classification}</TableCell>
                    <TableCell className="text-xs">{d.retention_days}d</TableCell>
                    <TableCell>
                      <Badge variant={d.status === "active" ? "default" : "secondary"}>{d.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      {d.status !== "active" && <Button size="sm" variant="outline" onClick={() => setStatus(d, "active")}>Activate</Button>}
                      {d.status === "active" && <Button size="sm" variant="outline" onClick={() => setStatus(d, "deprecated")}>Deprecate</Button>}
                      {d.status !== "archived" && <Button size="sm" variant="ghost" onClick={() => setStatus(d, "archived")}>Archive</Button>}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredDefs.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No event definitions</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="stream">
          <Card><CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>When</TableHead><TableHead>Event</TableHead><TableHead>Source</TableHead>
                <TableHead>Identity</TableHead><TableHead>Properties</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {filteredEvents.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="text-xs whitespace-nowrap">{new Date(e.occurred_at).toLocaleString()}</TableCell>
                    <TableCell className="font-mono text-xs">{e.name}</TableCell>
                    <TableCell className="text-xs">{e.source}</TableCell>
                    <TableCell className="text-xs">{e.user_id ? "user" : "anonymous"}</TableCell>
                    <TableCell className="font-mono text-[11px] max-w-[380px] truncate">
                      {JSON.stringify(e.properties)}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredEvents.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No events ingested yet</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="sessions">
          <Card><CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Session</TableHead><TableHead>Started</TableHead><TableHead>Events</TableHead>
                <TableHead>Device</TableHead><TableHead>Entry</TableHead><TableHead>Exit</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {sessions.map((s) => (
                  <TableRow key={s.session_id}>
                    <TableCell className="font-mono text-[11px]">{s.session_id.slice(0, 12)}</TableCell>
                    <TableCell className="text-xs">{new Date(s.started_at).toLocaleString()}</TableCell>
                    <TableCell>{s.event_count}</TableCell>
                    <TableCell className="text-xs">{s.device ?? "-"}</TableCell>
                    <TableCell className="text-xs">{s.entry_path ?? "-"}</TableCell>
                    <TableCell className="text-xs">{s.exit_path ?? "-"}</TableCell>
                  </TableRow>
                ))}
                {sessions.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No sessions</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="goals">
          <Card><CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Key</TableHead><TableHead>Name</TableHead><TableHead>Type</TableHead>
                <TableHead>Trigger</TableHead><TableHead>Window</TableHead><TableHead>Status</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {goals.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="font-mono text-xs">{g.key}</TableCell>
                    <TableCell>{g.name}</TableCell>
                    <TableCell><Badge variant="outline">{g.goal_type}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{g.trigger_event}</TableCell>
                    <TableCell className="text-xs">{g.conversion_window_hours}h</TableCell>
                    <TableCell><Badge variant={g.status === "active" ? "default" : "secondary"}>{g.status}</Badge></TableCell>
                  </TableRow>
                ))}
                {goals.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No goals</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="metrics">
          <Card><CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Key</TableHead><TableHead>Name</TableHead><TableHead>Aggregation</TableHead>
                <TableHead>Source event</TableHead><TableHead>Owner</TableHead><TableHead>Status</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {metrics.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs">{m.key}</TableCell>
                    <TableCell>{m.name}</TableCell>
                    <TableCell><Badge variant="outline">{m.aggregation}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{m.source_event ?? "-"}</TableCell>
                    <TableCell className="text-xs">{m.owner ?? "-"}</TableCell>
                    <TableCell><Badge variant={m.status === "active" ? "default" : "secondary"}>{m.status}</Badge></TableCell>
                  </TableRow>
                ))}
                {metrics.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No metrics</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="dlq">
          <Card><CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>When</TableHead><TableHead>Event</TableHead><TableHead>Reason</TableHead><TableHead>Errors</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {dlq.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</TableCell>
                    <TableCell className="font-mono text-xs">{r.event_name ?? "-"}</TableCell>
                    <TableCell className="text-xs">{r.reason}</TableCell>
                    <TableCell className="font-mono text-[11px] max-w-[420px] truncate">{JSON.stringify(r.errors)}</TableCell>
                  </TableRow>
                ))}
                {dlq.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No rejected events</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}
