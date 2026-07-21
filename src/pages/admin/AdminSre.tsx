import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

type Slo = { id: string; service: string; name: string; objective: number; window_days: number; enabled: boolean };
type Measurement = { slo_id: string; attainment: number; error_budget_remaining: number; measured_at: string };
type Incident = { id: string; title: string; severity: string; status: string; started_at: string; resolved_at: string | null; is_public: boolean };

export default function AdminSre() {
  const [slos, setSlos] = useState<Slo[]>([]);
  const [measurements, setMeasurements] = useState<Record<string, Measurement>>({});
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [newSlo, setNewSlo] = useState({ service: "", name: "Availability", objective: 99.9, window_days: 30 });
  const [newInc, setNewInc] = useState({ title: "", severity: "SEV3", body: "" });

  async function load() {
    const [{ data: s }, { data: m }, { data: i }] = await Promise.all([
      supabase.from("slo_definitions").select("*").order("service"),
      supabase.from("slo_measurements").select("*").order("measured_at", { ascending: false }).limit(200),
      supabase.from("incidents").select("*").order("started_at", { ascending: false }).limit(50),
    ]);
    setSlos((s as any) ?? []);
    const map: Record<string, Measurement> = {};
    for (const row of (m as any[]) ?? []) if (!map[row.slo_id]) map[row.slo_id] = row;
    setMeasurements(map);
    setIncidents((i as any) ?? []);
  }
  useEffect(() => { load(); }, []);

  async function addSlo() {
    const { error } = await supabase.from("slo_definitions").insert(newSlo);
    if (error) return toast.error(error.message);
    toast.success("SLO created");
    setNewSlo({ service: "", name: "Availability", objective: 99.9, window_days: 30 });
    load();
  }
  async function recomputeSlos() {
    const { error } = await supabase.functions.invoke("slo-compute");
    if (error) return toast.error(error.message);
    toast.success("SLO measurements refreshed");
    load();
  }
  async function createIncident() {
    const { data: u } = await supabase.auth.getUser();
    const { data: inc, error } = await supabase.from("incidents").insert({
      title: newInc.title, severity: newInc.severity, created_by: u.user?.id, commander_id: u.user?.id,
    }).select().single();
    if (error) return toast.error(error.message);
    if (newInc.body) {
      await supabase.from("incident_updates").insert({ incident_id: inc.id, status: "investigating", body: newInc.body, posted_by: u.user?.id });
    }
    toast.success("Incident opened");
    setNewInc({ title: "", severity: "SEV3", body: "" });
    load();
  }
  async function updateIncidentStatus(id: string, status: string) {
    const patch: any = { status };
    if (status === "resolved") patch.resolved_at = new Date().toISOString();
    const { error } = await supabase.from("incidents").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Updated");
    load();
  }

  return (
    <main className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">SRE & Incident Management</h1>
          <p className="text-muted-foreground">SLOs, error budgets, incidents, and postmortems.</p>
        </div>
        <Button onClick={recomputeSlos}>Recompute SLOs</Button>
      </div>

      <Tabs defaultValue="slos">
        <TabsList>
          <TabsTrigger value="slos">SLOs</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
          <TabsTrigger value="status">Status page</TabsTrigger>
        </TabsList>

        <TabsContent value="slos" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Define SLO</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div><Label>Service</Label><Input value={newSlo.service} onChange={e => setNewSlo({ ...newSlo, service: e.target.value })} placeholder="ai-summarize" /></div>
              <div><Label>Name</Label><Input value={newSlo.name} onChange={e => setNewSlo({ ...newSlo, name: e.target.value })} /></div>
              <div><Label>Objective (%)</Label><Input type="number" step="0.01" value={newSlo.objective} onChange={e => setNewSlo({ ...newSlo, objective: Number(e.target.value) })} /></div>
              <div><Label>Window (days)</Label><Input type="number" value={newSlo.window_days} onChange={e => setNewSlo({ ...newSlo, window_days: Number(e.target.value) })} /></div>
              <div className="flex items-end"><Button onClick={addSlo} disabled={!newSlo.service}>Add SLO</Button></div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {slos.map(s => {
              const m = measurements[s.id];
              const breach = m && m.attainment < s.objective;
              return (
                <Card key={s.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-base">{s.service}</CardTitle>
                        <div className="text-xs text-muted-foreground">{s.name} | {s.window_days}d</div>
                      </div>
                      <Badge variant={breach ? "destructive" : "secondary"}>{s.objective}%</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between text-sm"><span>Attainment</span><span className="font-mono">{m ? m.attainment.toFixed(3) : "-"}%</span></div>
                    <div className="flex justify-between text-sm"><span>Error budget left</span><span className="font-mono">{m ? m.error_budget_remaining.toFixed(1) : "-"}%</span></div>
                    <div className="h-2 bg-muted rounded overflow-hidden">
                      <div className={`h-full ${breach ? "bg-destructive" : "bg-primary"}`} style={{ width: `${m?.error_budget_remaining ?? 100}%` }} />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {!slos.length && <div className="text-muted-foreground col-span-full">No SLOs defined yet.</div>}
          </div>
        </TabsContent>

        <TabsContent value="incidents" className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Declare incident</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2"><Label>Title</Label><Input value={newInc.title} onChange={e => setNewInc({ ...newInc, title: e.target.value })} /></div>
                <div>
                  <Label>Severity</Label>
                  <Select value={newInc.severity} onValueChange={v => setNewInc({ ...newInc, severity: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["SEV1","SEV2","SEV3","SEV4"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div><Label>Initial update</Label><Textarea value={newInc.body} onChange={e => setNewInc({ ...newInc, body: e.target.value })} /></div>
              <Button onClick={createIncident} disabled={!newInc.title}>Open incident</Button>
            </CardContent>
          </Card>
          <div className="space-y-2">
            {incidents.map(i => (
              <Card key={i.id}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{i.title}</div>
                    <div className="text-xs text-muted-foreground">Started {new Date(i.started_at).toLocaleString()} {i.resolved_at ? `| Resolved ${new Date(i.resolved_at).toLocaleString()}` : ""}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={i.severity === "SEV1" ? "destructive" : "secondary"}>{i.severity}</Badge>
                    <Select value={i.status} onValueChange={v => updateIncidentStatus(i.id, v)}>
                      <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["investigating","identified","monitoring","resolved"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            ))}
            {!incidents.length && <div className="text-muted-foreground">No incidents.</div>}
          </div>
        </TabsContent>

        <TabsContent value="status">
          <Card>
            <CardHeader><CardTitle>Public status page</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">Visitors see published incidents and SLO health at <a href="/status" className="text-primary underline">/status</a>.</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}
