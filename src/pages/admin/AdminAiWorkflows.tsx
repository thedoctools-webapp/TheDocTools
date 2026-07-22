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

      <ApprovalsAndTriggers />
    </div>
  );
}

function ApprovalsAndTriggers() {
  const [approvals, setApprovals] = useState<AiWorkflowApproval[]>([]);
  const [triggers, setTriggers] = useState<any[]>([]);
  const [defs, setDefs] = useState<Def[]>([]);
  const [reason, setReason] = useState<Record<string, string>>({});
  const [eventType, setEventType] = useState("");
  const [eventPayload, setEventPayload] = useState("{}");
  const [newTrig, setNewTrig] = useState({ workflow_id: "", event_type: "", filter: "{}", input_template: "{}" });

  const load = async () => {
    setApprovals(await listMyPendingApprovals());
    const [{ data: t }, { data: d }] = await Promise.all([
      supabase.from("ai_workflow_triggers").select("*").order("created_at", { ascending: false }),
      supabase.from("ai_workflow_definitions").select("id,slug,name,version,active").eq("active", true).order("slug"),
    ]);
    setTriggers(t ?? []);
    setDefs((d ?? []) as Def[]);
  };
  useEffect(() => { load(); }, []);

  const decide = async (id: string, decision: "approve" | "reject") => {
    try {
      await decideApproval({ approvalId: id, decision, reason: reason[id] });
      toast.success(`Approval ${decision}d`);
      await load();
    } catch (e: any) { toast.error(e?.message ?? "Failed"); }
  };

  const dispatch = async () => {
    if (!eventType) return;
    try {
      let payload: Record<string, unknown> = {};
      try { payload = JSON.parse(eventPayload || "{}"); } catch { toast.error("Invalid payload JSON"); return; }
      const res = await dispatchAiEvent(eventType, payload);
      toast.success(`Started ${res.started.length} run(s)`);
    } catch (e: any) { toast.error(e?.message ?? "Failed"); }
  };

  const saveTrigger = async () => {
    try {
      const filter = JSON.parse(newTrig.filter || "{}");
      const input_template = JSON.parse(newTrig.input_template || "{}");
      const { error } = await supabase.from("ai_workflow_triggers").insert({
        workflow_id: newTrig.workflow_id, event_type: newTrig.event_type,
        filter, input_template, enabled: true,
      } as never);
      if (error) throw error;
      toast.success("Trigger saved");
      setNewTrig({ workflow_id: "", event_type: "", filter: "{}", input_template: "{}" });
      await load();
    } catch (e: any) { toast.error(e?.message ?? "Failed"); }
  };

  const toggleTrigger = async (id: string, enabled: boolean) => {
    await supabase.from("ai_workflow_triggers").update({ enabled: !enabled } as never).eq("id", id);
    await load();
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>My pending approvals</CardTitle></CardHeader>
        <CardContent className="space-y-3 max-h-[400px] overflow-auto">
          {approvals.length === 0 && <p className="text-sm text-muted-foreground">Nothing waiting for you.</p>}
          {approvals.map(a => (
            <div key={a.id} className="border rounded p-3 space-y-2">
              <div className="text-xs font-mono text-muted-foreground">run {a.run_id.slice(0, 8)} | node {a.node_key}</div>
              <pre className="text-xs bg-muted p-2 rounded max-h-32 overflow-auto">{JSON.stringify(a.payload, null, 2)}</pre>
              <Input placeholder="Reason (optional)" value={reason[a.id] ?? ""} onChange={e => setReason(r => ({ ...r, [a.id]: e.target.value }))} />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => decide(a.id, "approve")}>Approve</Button>
                <Button size="sm" variant="destructive" onClick={() => decide(a.id, "reject")}>Reject</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Event triggers</CardTitle></CardHeader>
        <CardContent className="space-y-4 max-h-[400px] overflow-auto">
          <div className="space-y-2 border-b pb-3">
            <p className="text-xs font-medium text-muted-foreground">Dispatch a test event</p>
            <div className="flex gap-2">
              <Input placeholder="event_type" value={eventType} onChange={e => setEventType(e.target.value)} />
              <Button size="sm" onClick={dispatch}>Dispatch</Button>
            </div>
            <Textarea placeholder='{"key":"value"}' value={eventPayload} onChange={e => setEventPayload(e.target.value)} rows={2} />
          </div>

          <div className="space-y-2 border-b pb-3">
            <p className="text-xs font-medium text-muted-foreground">New trigger</p>
            <select className="w-full text-sm border rounded p-2 bg-background" value={newTrig.workflow_id}
              onChange={e => setNewTrig(t => ({ ...t, workflow_id: e.target.value }))}>
              <option value="">Select workflow</option>
              {defs.map(d => <option key={d.id} value={d.id}>{d.slug}</option>)}
            </select>
            <Input placeholder="event_type" value={newTrig.event_type}
              onChange={e => setNewTrig(t => ({ ...t, event_type: e.target.value }))} />
            <Textarea placeholder='filter JSON (e.g. {"kind":"pdf"})' value={newTrig.filter} rows={2}
              onChange={e => setNewTrig(t => ({ ...t, filter: e.target.value }))} />
            <Textarea placeholder='input template (e.g. {"text":"{{payload.body}}"})' value={newTrig.input_template} rows={2}
              onChange={e => setNewTrig(t => ({ ...t, input_template: e.target.value }))} />
            <Button size="sm" onClick={saveTrigger} disabled={!newTrig.workflow_id || !newTrig.event_type}>Save trigger</Button>
          </div>

          <div className="space-y-1">
            {triggers.map(t => (
              <div key={t.id} className="text-xs border rounded p-2 flex justify-between items-center">
                <div>
                  <div className="font-mono">{t.event_type}</div>
                  <div className="text-muted-foreground">wf {String(t.workflow_id).slice(0, 8)}</div>
                </div>
                <Button size="sm" variant={t.enabled ? "secondary" : "outline"} onClick={() => toggleTrigger(t.id, t.enabled)}>
                  {t.enabled ? "Enabled" : "Disabled"}
                </Button>
              </div>
            ))}
            {triggers.length === 0 && <p className="text-sm text-muted-foreground">No triggers yet.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

