import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Incident = { id: string; title: string; severity: string; status: string; started_at: string; resolved_at: string | null };
type Update = { id: string; incident_id: string; status: string; body: string; created_at: string };
type Slo = { id: string; service: string; name: string; objective: number };
type Measurement = { slo_id: string; attainment: number; measured_at: string };

export default function StatusPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [slos, setSlos] = useState<Slo[]>([]);
  const [measurements, setMeasurements] = useState<Record<string, Measurement>>({});

  useEffect(() => {
    (async () => {
      const [{ data: inc }, { data: upd }, { data: s }, { data: m }] = await Promise.all([
        supabase.from("incidents").select("*").eq("is_public", true).order("started_at", { ascending: false }).limit(20),
        supabase.from("incident_updates").select("*").order("created_at", { ascending: false }).limit(200),
        supabase.from("slo_definitions").select("*").eq("enabled", true),
        supabase.from("slo_measurements").select("*").order("measured_at", { ascending: false }).limit(500),
      ]);
      setIncidents((inc as any) ?? []);
      setUpdates((upd as any) ?? []);
      setSlos((s as any) ?? []);
      const map: Record<string, Measurement> = {};
      for (const row of (m as any[]) ?? []) if (!map[row.slo_id]) map[row.slo_id] = row;
      setMeasurements(map);
    })();
  }, []);

  const active = incidents.filter(i => i.status !== "resolved");
  const overall = active.length === 0 ? "All systems operational" : `${active.length} ongoing incident${active.length > 1 ? "s" : ""}`;

  return (
    <main className="container mx-auto max-w-4xl p-6 space-y-6">
      <header className="text-center py-8">
        <h1 className="text-4xl font-bold">System Status</h1>
        <Badge variant={active.length ? "destructive" : "secondary"} className="mt-3 text-base px-4 py-1">{overall}</Badge>
      </header>

      <Card>
        <CardHeader><CardTitle>Service health</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {slos.map(s => {
            const m = measurements[s.id];
            const ok = !m || m.attainment >= s.objective;
            return (
              <div key={s.id} className="flex justify-between items-center py-2 border-b last:border-b-0">
                <div>
                  <div className="font-medium">{s.service}</div>
                  <div className="text-xs text-muted-foreground">{s.name}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-mono">{m ? m.attainment.toFixed(2) : "-"}%</span>
                  <Badge variant={ok ? "secondary" : "destructive"}>{ok ? "Operational" : "Degraded"}</Badge>
                </div>
              </div>
            );
          })}
          {!slos.length && <div className="text-muted-foreground text-sm">No services monitored yet.</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Incident history</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {incidents.map(i => {
            const timeline = updates.filter(u => u.incident_id === i.id);
            return (
              <div key={i.id} className="border-l-2 pl-4 pb-2" style={{ borderColor: i.status === "resolved" ? "hsl(var(--muted))" : "hsl(var(--destructive))" }}>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{i.title}</span>
                  <Badge variant={i.status === "resolved" ? "secondary" : "destructive"}>{i.status}</Badge>
                  <Badge variant="outline">{i.severity}</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-1">{new Date(i.started_at).toLocaleString()}</div>
                <div className="mt-2 space-y-1">
                  {timeline.map(u => (
                    <div key={u.id} className="text-sm">
                      <span className="text-muted-foreground text-xs">{new Date(u.created_at).toLocaleString()} | {u.status}: </span>
                      {u.body}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {!incidents.length && <div className="text-muted-foreground text-sm">No incidents reported.</div>}
        </CardContent>
      </Card>
    </main>
  );
}
