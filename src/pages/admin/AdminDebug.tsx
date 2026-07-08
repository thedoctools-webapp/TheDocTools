import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getDiagnostics, clearDiagnostics, type DiagnosticEvent } from "@/lib/diagnostics";
import SEOHead from "@/components/SEOHead";

type AiRun = { id: string; status: string; model: string | null; error: string | null; created_at: string };
type EventRow = { id: string; name: string; created_at: string; properties: unknown };

const AdminDebug = () => {
  const [diag, setDiag] = useState<DiagnosticEvent[]>([]);
  const [runs, setRuns] = useState<AiRun[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    setDiag(getDiagnostics());
    const [r, e] = await Promise.all([
      supabase.from("ai_runs").select("id,status,model,error,created_at").order("created_at", { ascending: false }).limit(50),
      supabase.from("events").select("id,name,created_at,properties").order("created_at", { ascending: false }).limit(100),
    ]);
    if (r.data) setRuns(r.data as AiRun[]);
    if (e.data) setEvents(e.data as EventRow[]);
    setLoading(false);
  };

  useEffect(() => { refresh(); }, []);

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <SEOHead title="Debug | DocTools Admin" description="Recent frontend telemetry, AI runs, and diagnostics." />
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Debug console</h1>
          <p className="text-muted-foreground text-sm mt-1">Runtime diagnostics, recent events, and job runs.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => { clearDiagnostics(); setDiag([]); }}>
            Clear diagnostics
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={`Runtime diagnostics (${diag.length})`}>
          {diag.length === 0 ? <Empty>No client-side issues captured this session.</Empty> : (
            <Table rows={diag.map((d) => ({
              a: d.kind + (d.status ? ` ${d.status}` : ""),
              b: d.message,
              c: new Date(d.at).toLocaleTimeString(),
            }))} headers={["Kind", "Message", "Time"]} />
          )}
        </Section>

        <Section title={`AI runs (${runs.length})`}>
          {runs.length === 0 ? <Empty>No AI runs.</Empty> : (
            <Table rows={runs.map((r) => ({
              a: r.status,
              b: r.model || "|",
              c: (r.error || "").slice(0, 60),
              d: new Date(r.created_at).toLocaleString(),
            }))} headers={["Status", "Model", "Error", "When"]} />
          )}
        </Section>

        <Section title={`Recent events (${events.length})`} wide>
          {events.length === 0 ? <Empty>No telemetry events yet.</Empty> : (
            <Table rows={events.map((e) => ({
              a: e.name,
              b: JSON.stringify(e.properties).slice(0, 80),
              c: new Date(e.created_at).toLocaleString(),
            }))} headers={["Event", "Properties", "When"]} />
          )}
        </Section>
      </div>
    </div>
  );
};

const Section = ({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) => (
  <div className={`rounded-lg border bg-card p-4 ${wide ? "lg:col-span-2" : ""}`}>
    <h2 className="mb-3 text-sm font-semibold">{title}</h2>
    {children}
  </div>
);

const Empty = ({ children }: { children: React.ReactNode }) => (
  <div className="text-xs text-muted-foreground p-4 text-center">{children}</div>
);

const Table = ({ headers, rows }: { headers: string[]; rows: Record<string, string>[] }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-xs">
      <thead>
        <tr className="border-b text-left text-muted-foreground">
          {headers.map((h) => <th key={h} className="pb-2 pr-3 font-medium">{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b last:border-0">
            {Object.values(r).map((v, j) => (
              <td key={j} className="py-2 pr-3 font-mono align-top max-w-[300px] truncate">{v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default AdminDebug;
