import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Cpu, Trash2, ShieldCheck, Activity } from "lucide-react";
import { EXECUTION_SLOS, sloVerdict } from "@/lib/execution/slo";
import { supabase as sb } from "@/integrations/supabase/client";

type Health = {
  service: string;
  status: "ok" | "warn" | "degraded" | "error";
  metrics?: {
    queue_depth: number;
    oldest_pending_age_seconds: number;
    availability_24h: number;
    error_rate_24h: number;
    dead_letter_rate_24h: number;
    cache_hit_ratio_24h: number;
  };
};

type Flag = {
  id: string;
  slug: string;
  description: string | null;
  is_enabled: boolean;
  rollout_percentage: number | null;
  updated_at: string;
};

type Exec = {
  id: string;
  tool_slug: string;
  status: string;
  attempt: number | null;
  duration_ms: number | null;
  correlation_id: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  metadata: Record<string, unknown> | null;
};

type Override = {
  id: string;
  scope_type: string;
  scope_id: string;
  override_type: string;
  multiplier: number | null;
  reason: string | null;
  expires_at: string | null;
  created_at: string;
};

function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

export default function AdminExecutionEngine() {
  const qc = useQueryClient();

  // --- Flags ---
  const flagsQ = useQuery({
    queryKey: ["exec-engine", "flags"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_flags")
        .select("id, slug, description, is_enabled, rollout_percentage, updated_at")
        .like("slug", "execution_engine.%")
        .is("deleted_at", null)
        .order("slug");
      if (error) throw error;
      return (data ?? []) as Flag[];
    },
  });

  const updateFlag = useMutation({
    mutationFn: async (p: Partial<Flag> & { id: string }) => {
      const { id, ...rest } = p;
      const { error } = await supabase
        .from("feature_flags")
        .update({ ...rest, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exec-engine", "flags"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const master = flagsQ.data?.find((f) => f.slug === "execution_engine.enabled");
  const perTool = (flagsQ.data ?? []).filter((f) => f.slug.startsWith("execution_engine.tool."));

  // --- Recent executions (24h) ---
  const runsQ = useQuery({
    queryKey: ["exec-engine", "runs"],
    refetchInterval: 15_000,
    queryFn: async () => {
      const since = new Date(Date.now() - 24 * 3600_000).toISOString();
      // Every execution of the 24 hours is read in pages so the gauges are complete.
      return readAllRows<Exec>("tool_executions", (lo, hi) =>
        (supabase as any)
          .from("tool_executions")
          .select("id, tool_slug, status, attempt, duration_ms, correlation_id, created_at, started_at, finished_at, metadata")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(lo, hi),
      );
    },
  });

  // --- SLO gauges derived from runs ---
  const slo = useMemo(() => {
    const rows = runsQ.data ?? [];
    const terminal = rows.filter((r) => ["succeeded", "failed", "canceled", "dead_lettered", "timed_out"].includes(r.status));
    const success = terminal.filter((r) => r.status === "succeeded").length;
    const availability = terminal.length ? (success / terminal.length) * 100 : null;
    const retries = rows.filter((r) => (r.attempt ?? 1) > 1).length;
    const retryRate = rows.length ? (retries / rows.length) * 100 : null;
    const dlq = rows.filter((r) => r.status === "dead_lettered").length;
    const dlqRate = rows.length ? (dlq / rows.length) * 100 : null;
    const cacheHits = rows.filter((r) => (r.metadata as any)?.cache_hit === true).length;
    const cacheRatio = rows.length ? (cacheHits / rows.length) * 100 : null;

    const startLatency = rows
      .filter((r) => r.started_at)
      .map((r) => new Date(r.started_at!).getTime() - new Date(r.created_at).getTime())
      .filter((n) => n >= 0)
      .sort((a, b) => a - b);
    const p95Start = percentile(startLatency, 95);

    const dur = rows.filter((r) => r.duration_ms != null).map((r) => r.duration_ms as number).sort((a, b) => a - b);
    const p95Duration = percentile(dur, 95);

    return { availability, retryRate, dlqRate, cacheRatio, p95Start, p95Duration, total: rows.length };
  }, [runsQ.data]);

  // --- Overrides ---
  const overridesQ = useQuery({
    queryKey: ["exec-engine", "overrides"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("execution_admin_overrides")
        .select("id, scope_type, scope_id, override_type, multiplier, reason, expires_at, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Override[];
    },
  });

  const revokeOverride = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("execution_admin_overrides").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Override revoked");
      qc.invalidateQueries({ queryKey: ["exec-engine", "overrides"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [ovDialogOpen, setOvDialogOpen] = useState(false);

  return (
    <main className="container mx-auto px-4 py-10 max-w-6xl">
      <header className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Cpu className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">Execution Engine</h1>
        </div>
        <p className="text-muted-foreground">Rollout controls, live SLOs, and admin overrides.</p>
      </header>

      {/* Master switch */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Master switch</CardTitle>
          <CardDescription>
            Global gate for the Execution Engine. Individual tool flags also apply.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {flagsQ.isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : master ? (
            <FlagRow flag={master} onUpdate={(p) => updateFlag.mutate(p)} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Flag <code>execution_engine.enabled</code> not found.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Per-tool flags */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Per-tool rollout</CardTitle>
          <CardDescription>Ramp each tool independently. Admins always bypass.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {flagsQ.isLoading ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
          ) : perTool.length ? (
            perTool.map((f) => (
              <FlagRow key={f.id} flag={f} onUpdate={(p) => updateFlag.mutate(p)} />
            ))
          ) : (
            <p className="text-sm text-muted-foreground">No per-tool flags registered yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Live health (Wave 4) */}
      <LiveHealthCard />

      {/* SLO gauges */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">SLOs (last 24h)</CardTitle>
          <CardDescription>
            Derived from <code>tool_executions</code>. Targets from <code>ops/slo/execution.yml</code> (mirrored in <code>src/lib/execution/slo.ts</code>).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <SloGauge slo={EXECUTION_SLOS[0]} value={slo.availability} />
          <SloGauge slo={EXECUTION_SLOS[1]} value={slo.p95Start} labelOverride="p95 queue -> start" />
          <Gauge label="p95 duration" value={slo.p95Duration} unit="ms" target={5000} good="le" />
          <SloGauge slo={EXECUTION_SLOS[4]} value={slo.retryRate} />
          <SloGauge slo={EXECUTION_SLOS[5]} value={slo.dlqRate} />
          <SloGauge slo={EXECUTION_SLOS[6]} value={slo.cacheRatio} />
          <div className="col-span-full text-xs text-muted-foreground">
            Sample: {slo.total} executions in the last 24h.
          </div>
        </CardContent>
      </Card>

      {/* Recent runs */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Recent executions</CardTitle>
          <CardDescription>Newest 200 in the last 24h. Auto-refreshes every 15s.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {runsQ.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Tool</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Attempt</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Cache</TableHead>
                  <TableHead className="text-right">Correlation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(runsQ.data ?? []).slice(0, 100).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(r.created_at).toLocaleTimeString()}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.tool_slug}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="text-xs">{r.attempt ?? "-"}</TableCell>
                    <TableCell className="text-xs">{r.duration_ms != null ? `${r.duration_ms}ms` : "-"}</TableCell>
                    <TableCell className="text-xs">
                      {(r.metadata as any)?.cache_hit ? <Badge variant="secondary">HIT</Badge> : "-"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground truncate max-w-[160px]">
                      {r.correlation_id ? r.correlation_id.slice(0, 8) : "-"}
                    </TableCell>
                  </TableRow>
                ))}
                {(runsQ.data ?? []).length === 0 && (
                  <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                    No executions in the last 24h.
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Overrides */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" /> Admin overrides
            </CardTitle>
            <CardDescription>Quota bypass, rate-limit bypass, or cost multipliers.</CardDescription>
          </div>
          <Dialog open={ovDialogOpen} onOpenChange={setOvDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">Grant override</Button>
            </DialogTrigger>
            <GrantOverrideDialog
              onClose={() => setOvDialogOpen(false)}
              onGranted={() => {
                setOvDialogOpen(false);
                qc.invalidateQueries({ queryKey: ["exec-engine", "overrides"] });
              }}
            />
          </Dialog>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {overridesQ.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Multiplier</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(overridesQ.data ?? []).map((o) => (
                  <TableRow key={o.id}>
                    <TableCell><Badge variant="outline">{o.override_type}</Badge></TableCell>
                    <TableCell className="text-xs">{o.scope_type}</TableCell>
                    <TableCell className="font-mono text-xs">{o.scope_id}</TableCell>
                    <TableCell className="text-xs">{o.multiplier ?? "-"}</TableCell>
                    <TableCell className="text-xs max-w-[220px] truncate">{o.reason ?? "-"}</TableCell>
                    <TableCell className="text-xs">
                      {o.expires_at ? new Date(o.expires_at).toLocaleString() : "never"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost" aria-label="Revoke override" onClick={() => revokeOverride.mutate(o.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {(overridesQ.data ?? []).length === 0 && (
                  <TableRow><TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                    No active overrides.
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

function LiveHealthCard() {
  const q = useQuery({
    queryKey: ["exec-engine", "health"],
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await sb.functions.invoke("execution-health", { method: "GET" });
      if (error) throw error;
      return data as Health;
    },
  });
  const h = q.data;
  const badge = h?.status === "ok" ? "default" : h?.status === "warn" ? "secondary" : "destructive";
  return (
    <Card className="mb-6">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            <Activity className="h-5 w-5" /> Live health
          </CardTitle>
          <CardDescription>
            Fresh snapshot from <code>execution-health</code>. Auto-refreshes every 15s.
          </CardDescription>
        </div>
        {h && <Badge variant={badge as any}>{h.status}</Badge>}
      </CardHeader>
      <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {q.isLoading || !h?.metrics ? (
          <Skeleton className="h-16 w-full col-span-full" />
        ) : (
          <>
            <Gauge label="Queue depth" value={h.metrics.queue_depth} unit="count" target={500} good="le" />
            <Gauge label="Oldest pending" value={h.metrics.oldest_pending_age_seconds} unit="s" target={30} good="le" />
            <Gauge label="Availability (24h)" value={h.metrics.availability_24h * 100} unit="%" target={99.9} good="ge" />
            <Gauge label="Error rate (24h)" value={h.metrics.error_rate_24h * 100} unit="%" target={5} good="le" />
            <Gauge label="Dead-letter (24h)" value={h.metrics.dead_letter_rate_24h * 100} unit="%" target={0.1} good="le" />
            <Gauge label="Cache hit (24h)" value={h.metrics.cache_hit_ratio_24h * 100} unit="%" target={30} good="ge" />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function SloGauge({ slo, value, labelOverride }: { slo: typeof EXECUTION_SLOS[number]; value: number | null | undefined; labelOverride?: string }) {
  // sloVerdict is called for its side of documenting intent; the visual
  // verdict is derived internally by Gauge from (value, target, good).
  void sloVerdict(slo, value ?? null);
  return (
    <Gauge
      label={labelOverride ?? slo.label}
      value={value ?? null}
      unit={slo.unit as any}
      target={slo.target}
      good={slo.direction}
    />
  );
}



function FlagRow({ flag, onUpdate }: { flag: Flag; onUpdate: (p: Partial<Flag> & { id: string }) => void }) {
  const [pct, setPct] = useState(flag.rollout_percentage ?? 0);
  const dirty = pct !== (flag.rollout_percentage ?? 0);

  return (
    <div className="rounded-md border p-3 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-mono text-sm">{flag.slug}</div>
          {flag.description && <div className="text-xs text-muted-foreground mt-1">{flag.description}</div>}
        </div>
        <div className="flex items-center gap-2">
          <Switch
            checked={flag.is_enabled}
            onCheckedChange={(v) => onUpdate({ id: flag.id, is_enabled: v })}
          />
          <span className="text-xs">{flag.is_enabled ? "on" : "off"}</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Label className="text-xs w-20">Rollout</Label>
        <Slider
          value={[pct]}
          min={0}
          max={100}
          step={1}
          onValueChange={(v) => setPct(v[0])}
          className="flex-1"
        />
        <span className="text-xs font-mono w-10 text-right">{pct}%</span>
        <Button
          size="sm"
          variant={dirty ? "default" : "outline"}
          disabled={!dirty}
          onClick={() => onUpdate({ id: flag.id, rollout_percentage: pct })}
        >
          Save
        </Button>
      </div>
    </div>
  );
}

function Gauge({
  label, value, unit, target, good,
}: { label: string; value: number | null; unit: string; target: number; good: "ge" | "le" }) {
  const meets = value == null ? null : good === "ge" ? value >= target : value <= target;
  const display = value == null ? "-" : value.toFixed(unit === "%" ? 2 : 0);
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <div className={`text-2xl font-semibold ${meets === false ? "text-destructive" : ""}`}>{display}</div>
        <div className="text-xs text-muted-foreground">{unit}</div>
      </div>
      <div className="text-xs text-muted-foreground mt-1">
        target {good === "ge" ? ">=" : "<="} {target}{unit}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variant =
    status === "succeeded" ? "default" :
    status === "failed" || status === "dead_lettered" || status === "timed_out" ? "destructive" :
    status === "canceled" ? "secondary" :
    "outline";
  return <Badge variant={variant as any}>{status}</Badge>;
}

function GrantOverrideDialog({ onClose, onGranted }: { onClose: () => void; onGranted: () => void }) {
  const [scopeType, setScopeType] = useState("user");
  const [scopeId, setScopeId] = useState("");
  const [overrideType, setOverrideType] = useState("quota_bypass");
  const [multiplier, setMultiplier] = useState<string>("");
  const [reason, setReason] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!scopeId.trim()) {
      toast.error("scope_id required");
      return;
    }
    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from("execution_admin_overrides").insert({
      scope_type: scopeType,
      scope_id: scopeId.trim(),
      override_type: overrideType,
      multiplier: multiplier ? Number(multiplier) : null,
      reason: reason.trim() || null,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      granted_by: userData.user?.id ?? null,
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Override granted");
    onGranted();
  };

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Grant execution override</DialogTitle>
        <DialogDescription>Bypasses or multipliers for quota / rate limits.</DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Scope type</Label>
            <Select value={scopeType} onValueChange={setScopeType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="user">user</SelectItem>
                <SelectItem value="tenant">tenant</SelectItem>
                <SelectItem value="tool">tool</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Override type</Label>
            <Select value={overrideType} onValueChange={setOverrideType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="quota_bypass">quota_bypass</SelectItem>
                <SelectItem value="rate_limit_bypass">rate_limit_bypass</SelectItem>
                <SelectItem value="quota_multiplier">quota_multiplier</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>Scope ID</Label>
          <Input value={scopeId} onChange={(e) => setScopeId(e.target.value)} placeholder="user_id, tenant_id, or tool slug" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Multiplier (optional)</Label>
            <Input type="number" step="0.1" value={multiplier} onChange={(e) => setMultiplier(e.target.value)} placeholder="e.g. 2.0" />
          </div>
          <div>
            <Label>Expires (optional)</Label>
            <Input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </div>
        </div>
        <div>
          <Label>Reason</Label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Support ticket #..." />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} disabled={saving}>{saving ? "Granting..." : "Grant"}</Button>
      </DialogFooter>
    </DialogContent>
  );
}
