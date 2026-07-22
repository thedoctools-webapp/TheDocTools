import { useEffect, useState } from "react";
import { listMyAiRuns, listAiRunSteps, listAiRunEvents, startAiWorkflow, listMyPendingApprovals, decideApproval, dispatchAiEvent, type AiWorkflowRun, type AiWorkflowStep, type AiWorkflowApproval } from "@/lib/workflow/ai";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface Def { id: string; slug: string; name: string; version: number; active: boolean }

export default function AdminAiWorkflows() {
  const [defs, setDefs] = useState<Def[]>([]);
  const [runs, setRuns] = useState<AiWorkflowRun[]>([]);
  const [selected, setSelected] = useState<AiWorkflowRun | null>(null);
  const [steps, setSteps] = useState<AiWorkflowStep[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [slug, setSlug] = useState("");
  const [payload, setPayload] = useState("{}");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const [{ data: d }, r] = await Promise.all([
      supabase.from("ai_workflow_definitions").select("id,slug,name,version,active").order("slug"),
      listMyAiRuns(50),
    ]);
    setDefs((d ?? []) as Def[]);
    setRuns(r);
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!selected) return;
    (async () => {
      setSteps(await listAiRunSteps(selected.id));
      setEvents(await listAiRunEvents(selected.id));
    })();
    const t = setInterval(async () => {
      setSteps(await listAiRunSteps(selected.id));
      setEvents(await listAiRunEvents(selected.id));
    }, 2000);
    return () => clearInterval(t);
  }, [selected]);

  const start = async () => {
    if (!slug) return;
    setLoading(true);
    try {
      let parsed: Record<string, unknown> = {};
      try { parsed = JSON.parse(payload || "{}"); } catch { toast.error("Invalid JSON input"); return; }
      const res = await startAiWorkflow({ definitionSlug: slug, input: parsed });
      toast.success(`Run ${res.run.id.slice(0, 8)} queued`);
      await load();
      setSelected(res.run);
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to start");
    } finally {
      setLoading(false);
    }
  };

  const tick = async () => {
    const { error } = await supabase.functions.invoke("ai-workflow-worker");
    if (error) toast.error(error.message); else toast.success("Worker tick sent");
    setTimeout(load, 800);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Workflow Engine</h1>
          <p className="text-muted-foreground">Definitions, runs, and live step timeline.</p>
        </div>
        <Button variant="outline" onClick={tick}>Trigger worker tick</Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Start a run</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 md:grid-cols-2">
            <Input placeholder="definition slug" value={slug} onChange={e => setSlug(e.target.value)} />
            <div className="flex flex-wrap gap-1">
              {defs.filter(d => d.active).map(d => (
                <Badge key={d.id} variant="secondary" className="cursor-pointer" onClick={() => setSlug(d.slug)}>
                  {d.slug} v{d.version}
                </Badge>
              ))}
              {defs.filter(d => d.active).length === 0 && <span className="text-sm text-muted-foreground">No active definitions yet.</span>}
            </div>
          </div>
          <Textarea placeholder='{"key":"value"}' value={payload} onChange={e => setPayload(e.target.value)} rows={4} />
          <Button onClick={start} disabled={loading || !slug}>Start run</Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Recent runs</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-[500px] overflow-auto">
            {runs.map(r => (
              <button key={r.id} onClick={() => setSelected(r)}
                className={`w-full text-left p-2 rounded border hover:bg-accent ${selected?.id === r.id ? "bg-accent" : ""}`}>
                <div className="flex justify-between text-sm">
                  <span className="font-mono">{r.id.slice(0, 8)}</span>
                  <Badge variant={r.status === "succeeded" ? "default" : r.status === "failed" ? "destructive" : "secondary"}>
                    {r.status}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</div>
              </button>
            ))}
            {runs.length === 0 && <p className="text-sm text-muted-foreground">No runs yet.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Timeline {selected ? `| ${selected.id.slice(0, 8)}` : ""}</CardTitle></CardHeader>
          <CardContent className="max-h-[500px] overflow-auto space-y-3">
            {!selected && <p className="text-sm text-muted-foreground">Select a run.</p>}
            {selected && (
              <>
                <div>
                  <h4 className="font-semibold text-sm mb-1">Steps</h4>
                  <div className="space-y-1">
                    {steps.map(s => (
                      <div key={s.id} className="text-xs border rounded p-2">
                        <div className="flex justify-between">
                          <span className="font-mono">{s.node_id} | {s.type}</span>
                          <Badge variant={s.status === "succeeded" ? "default" : s.status === "failed" ? "destructive" : "secondary"}>
                            {s.status}
                          </Badge>
                        </div>
                        {s.error != null && <pre className="mt-1 text-destructive whitespace-pre-wrap">{JSON.stringify(s.error, null, 2)}</pre>}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-sm mb-1">Events</h4>
                  <div className="space-y-1 font-mono text-xs">
                    {events.map(ev => (
                      <div key={ev.id}>
                        <span className="text-muted-foreground">{new Date(ev.created_at).toLocaleTimeString()}</span>{" "}
                        <span>{ev.type}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
