import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  listSecurityEvents,
  listDetections,
  listRules,
  listRiskSignals,
  listControls,
  listAuditChain,
  setRuleEnabled,
  setControlStatus,
  updateDetection,
  runDetections,
  verifyAuditChain,
  severityColor,
  type SecurityEvent,
  type Detection,
  type DetectionRule,
  type RiskSignal,
  type SecControl,
  type SecSeverity,
  type SecStatus,
} from "@/lib/security";

type ChainRow = Awaited<ReturnType<typeof listAuditChain>>[number];

export default function AdminSecurity() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [rules, setRules] = useState<DetectionRule[]>([]);
  const [risk, setRisk] = useState<RiskSignal[]>([]);
  const [controls, setControls] = useState<SecControl[]>([]);
  const [chain, setChain] = useState<ChainRow[]>([]);
  const [chainState, setChainState] = useState<string>("not verified");
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("open");
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    try {
      const [ev, det, rl, rs, ct, ch] = await Promise.all([
        listSecurityEvents({
          search: search || undefined,
          severity: severity === "all" ? undefined : (severity as SecSeverity),
          sinceHours: 168,
          limit: 200,
        }),
        listDetections(statusFilter === "all" ? undefined : (statusFilter as SecStatus)),
        listRules(),
        listRiskSignals(50),
        listControls(),
        listAuditChain(50),
      ]);
      setEvents(ev);
      setDetections(det);
      setRules(rl);
      setRisk(rs);
      setControls(ct);
      setChain(ch);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [severity, statusFilter]);

  const openCritical = detections.filter((d) => d.status === "open" && (d.severity === "critical" || d.severity === "high")).length;
  const highRisk = risk.filter((r) => r.score >= 55).length;

  async function onRunDetections() {
    try {
      const res = await runDetections();
      toast.success(`Detections run | ${res?.detections ?? 0} updated`);
      load();
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function onVerifyChain() {
    try {
      const res = await verifyAuditChain();
      setChainState(res.broken_seq ? `broken at seq ${res.broken_seq}` : `intact (${res.checked} entries)`);
      if (res.broken_seq) toast.error("Audit chain integrity failure");
      else toast.success("Audit chain intact");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function onTriage(id: string, status: SecStatus) {
    try {
      await updateDetection(id, { status, resolution_notes: notes[id] });
      toast.success(`Marked ${status.replace("_", " ")}`);
      load();
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <Helmet>
        <title>Security Center | DocTools Admin</title>
        <meta name="description" content="Security event monitoring, threat detections, risk scoring and compliance controls." />
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Security Center</h1>
          <p className="text-sm text-muted-foreground">Unified security events, detections, risk and compliance evidence.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={load} disabled={loading}>Refresh</Button>
          <Button onClick={onRunDetections}>Run detections</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Events (7d)</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{events.length}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Open high/critical</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{openCritical}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">High-risk actors</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{highRisk}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Audit chain</CardTitle></CardHeader><CardContent className="flex items-center gap-2 text-sm">{chainState}<Button size="sm" variant="outline" onClick={onVerifyChain}>Verify</Button></CardContent></Card>
      </div>

      <Tabs defaultValue="detections">
        <TabsList className="flex-wrap">
          <TabsTrigger value="detections">Detections</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="rules">Rules</TabsTrigger>
          <TabsTrigger value="risk">Risk</TabsTrigger>
          <TabsTrigger value="audit">Audit chain</TabsTrigger>
          <TabsTrigger value="compliance">Compliance</TabsTrigger>
        </TabsList>

        <TabsContent value="detections" className="space-y-4">
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["open", "investigating", "contained", "resolved", "false_positive", "all"].map((s) => (
                  <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {detections.length === 0 && <p className="text-sm text-muted-foreground">No detections for this filter.</p>}
          {detections.map((d) => (
            <Card key={d.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={severityColor(d.severity)}>{d.severity}</Badge>
                  <Badge variant="outline">{d.status.replace("_", " ")}</Badge>
                  <CardTitle className="text-base">{d.title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="text-muted-foreground">
                  rule {d.rule_slug} | {d.event_count} events | last seen {new Date(d.last_seen_at).toLocaleString()}
                </div>
                <Textarea
                  placeholder="Triage notes"
                  value={notes[d.id] ?? d.resolution_notes ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => onTriage(d.id, "investigating")}>Investigating</Button>
                  <Button size="sm" variant="outline" onClick={() => onTriage(d.id, "contained")}>Contained</Button>
                  <Button size="sm" onClick={() => onTriage(d.id, "resolved")}>Resolve</Button>
                  <Button size="sm" variant="ghost" onClick={() => onTriage(d.id, "false_positive")}>False positive</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="events" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input className="max-w-xs" placeholder="Filter by action" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={severity} onValueChange={setSeverity}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["all", "info", "low", "medium", "high", "critical"].map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={load}>Apply</Button>
          </div>
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="p-2">When</th><th className="p-2">Severity</th><th className="p-2">Category</th>
                    <th className="p-2">Action</th><th className="p-2">Outcome</th><th className="p-2">Actor</th><th className="p-2">Trace</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id} className="border-t border-border/50">
                      <td className="p-2 whitespace-nowrap">{new Date(e.occurred_at).toLocaleString()}</td>
                      <td className="p-2"><Badge className={severityColor(e.severity)}>{e.severity}</Badge></td>
                      <td className="p-2">{e.category}</td>
                      <td className="p-2 font-mono text-xs">{e.action}</td>
                      <td className="p-2">{e.outcome}</td>
                      <td className="p-2 font-mono text-xs">{e.actor_id?.slice(0, 8) ?? "anon"}</td>
                      <td className="p-2 font-mono text-xs">{e.trace_id?.slice(0, 12) ?? "-"}</td>
                    </tr>
                  ))}
                  {events.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={7}>No events recorded yet.</td></tr>}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rules" className="space-y-3">
          {rules.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge className={severityColor(r.severity)}>{r.severity}</Badge>
                    <span className="font-medium">{r.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">{r.slug}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{r.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.threshold}+ events in {r.window_minutes}m grouped by {r.group_by} | risk +{r.risk_weight}
                  </p>
                </div>
                <Switch
                  checked={r.enabled}
                  onCheckedChange={async (v) => {
                    try {
                      await setRuleEnabled(r.id, v);
                      setRules((prev) => prev.map((x) => (x.id === r.id ? { ...x, enabled: v } : x)));
                    } catch (err) {
                      toast.error((err as Error).message);
                    }
                  }}
                />
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="risk">
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr><th className="p-2">Subject</th><th className="p-2">Score</th><th className="p-2">Level</th><th className="p-2">Reasons</th><th className="p-2">Updated</th></tr>
                </thead>
                <tbody>
                  {risk.map((r) => (
                    <tr key={`${r.subject_type}:${r.subject_id}`} className="border-t border-border/50">
                      <td className="p-2 font-mono text-xs">{r.subject_id.slice(0, 12)}</td>
                      <td className="p-2 font-semibold">{r.score}</td>
                      <td className="p-2"><Badge className={severityColor(r.level)}>{r.level}</Badge></td>
                      <td className="p-2 text-xs">{Array.isArray(r.reasons) ? (r.reasons as string[]).join(", ") : ""}</td>
                      <td className="p-2 whitespace-nowrap">{new Date(r.updated_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {risk.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={5}>No risk signals yet.</td></tr>}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr><th className="p-2">Seq</th><th className="p-2">Action</th><th className="p-2">Actor</th><th className="p-2">Hash</th><th className="p-2">When</th></tr>
                </thead>
                <tbody>
                  {chain.map((c) => (
                    <tr key={c.seq} className="border-t border-border/50">
                      <td className="p-2">{c.seq}</td>
                      <td className="p-2 font-mono text-xs">{c.action}</td>
                      <td className="p-2 font-mono text-xs">{c.actor_id?.slice(0, 8) ?? "system"}</td>
                      <td className="p-2 font-mono text-xs">{c.hash.slice(0, 16)}…</td>
                      <td className="p-2 whitespace-nowrap">{new Date(c.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {chain.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={5}>No audit entries yet.</td></tr>}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="compliance" className="space-y-3">
          {controls.map((c) => (
            <Card key={c.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{c.framework}</Badge>
                    <span className="font-mono text-xs">{c.control_ref}</span>
                    <span className="font-medium">{c.title}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{c.description}</p>
                  {c.last_reviewed_at && (
                    <p className="text-xs text-muted-foreground">Reviewed {new Date(c.last_reviewed_at).toLocaleDateString()}</p>
                  )}
                </div>
                <Select
                  value={c.status}
                  onValueChange={async (v) => {
                    try {
                      await setControlStatus(c.id, v);
                      setControls((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: v } : x)));
                      toast.success("Control updated");
                    } catch (err) {
                      toast.error((err as Error).message);
                    }
                  }}
                >
                  <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["implemented", "partial", "planned", "not_applicable"].map((s) => (
                      <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
