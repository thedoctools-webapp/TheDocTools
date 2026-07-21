import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Loader2, RefreshCw, ShieldCheck, ShieldAlert, PlayCircle } from "lucide-react";

interface Domain {
  id: string;
  domain: string;
  tenant_id: string;
  verification_token: string | null;
  verification_status: string;
  is_verified: boolean;
  attempts: number;
  last_checked_at: string | null;
  verified_at: string | null;
  last_error: string | null;
}
interface Tenant { id: string; name: string; slug: string; scim_enabled: boolean }
interface Drill {
  id: string;
  drill_type: string;
  region: string | null;
  status: string;
  checksum: string | null;
  duration_ms: number | null;
  notes: string | null;
  started_at: string;
  finished_at: string | null;
}
interface FailoverEvent {
  id: string;
  from_region: string;
  to_region: string;
  status: string;
  rto_seconds: number | null;
  rpo_seconds: number | null;
  notes: string | null;
  started_at: string;
}

export default function AdminDr() {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [drills, setDrills] = useState<Drill[]>([]);
  const [events, setEvents] = useState<FailoverEvent[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [fo, setFo] = useState({ from_region: "us", to_region: "eu", rto_seconds: 1800, rpo_seconds: 300, notes: "" });

  async function load() {
    const [d, t, r, f] = await Promise.all([
      supabase.from("tenant_domains").select("*").order("created_at", { ascending: false }),
      supabase.from("tenants").select("id,name,slug,scim_enabled").order("name"),
      supabase.from("restore_drills").select("*").order("started_at", { ascending: false }).limit(24),
      supabase.from("dr_failover_events").select("*").order("started_at", { ascending: false }).limit(24),
    ]);
    setDomains((d.data ?? []) as Domain[]);
    setTenants((t.data ?? []) as Tenant[]);
    setDrills((r.data ?? []) as Drill[]);
    setEvents((f.data ?? []) as FailoverEvent[]);
  }
  useEffect(() => { load(); }, []);

  async function recheckDomain(id: string) {
    setBusy(id);
    const { data, error } = await supabase.functions.invoke("tenant-domain-verify", { body: { domain_id: id } });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success(`Status: ${(data as { status?: string })?.status ?? "checked"}`);
    load();
  }
  async function sweep() {
    setBusy("sweep");
    const { error } = await supabase.functions.invoke("tenant-domain-verify", { body: { poll: true } });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Domain verification sweep triggered");
    load();
  }
  async function runDrill() {
    setBusy("drill");
    const { data, error } = await supabase.functions.invoke("restore-drill-run", { body: { drill_type: "manual" } });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success(`Drill ${(data as { status?: string })?.status ?? "recorded"}`);
    load();
  }
  async function recordFailover() {
    setBusy("fo");
    const { error } = await supabase.from("dr_failover_events").insert({ ...fo, status: "drill" });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success("Failover drill logged");
    setFo({ ...fo, notes: "" });
    load();
  }
  async function toggleScim(id: string, on: boolean) {
    const { error } = await supabase.from("tenants").update({ scim_enabled: on }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`SCIM ${on ? "enabled" : "disabled"}`);
    load();
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Multi-tenant & DR</h1>
        <p className="text-muted-foreground">Domain verification, restore drills, cross-region failover, and SCIM rollout.</p>
      </div>

      <Tabs defaultValue="domains">
        <TabsList>
          <TabsTrigger value="domains">Domains</TabsTrigger>
          <TabsTrigger value="drills">Restore drills</TabsTrigger>
          <TabsTrigger value="failover">Failover</TabsTrigger>
          <TabsTrigger value="scim">SCIM rollout</TabsTrigger>
        </TabsList>

        <TabsContent value="domains">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Tenant custom domains</CardTitle>
                <CardDescription>TXT challenge: add <code>_doctools.&lt;domain&gt;</code> with the token value, then re-check.</CardDescription>
              </div>
              <Button onClick={sweep} disabled={busy === "sweep"} variant="outline" size="sm">
                {busy === "sweep" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Sweep pending
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {domains.length === 0 && <p className="text-sm text-muted-foreground">No domains yet.</p>}
              {domains.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-4 rounded border p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">{d.domain}</span>
                      {d.is_verified ? (
                        <Badge variant="default"><ShieldCheck className="mr-1 h-3 w-3" />verified</Badge>
                      ) : (
                        <Badge variant="secondary"><ShieldAlert className="mr-1 h-3 w-3" />{d.verification_status}</Badge>
                      )}
                      <span className="text-xs text-muted-foreground">attempts: {d.attempts}</span>
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      TXT _doctools.{d.domain} = <span className="font-mono">{d.verification_token ?? "(no token)"}</span>
                    </div>
                    {d.last_error && <div className="text-xs text-destructive truncate">{d.last_error}</div>}
                  </div>
                  <Button size="sm" variant="outline" onClick={() => recheckDomain(d.id)} disabled={busy === d.id}>
                    {busy === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Re-check"}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="drills">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Restore drills</CardTitle>
                <CardDescription>Monthly automation records a checksum snapshot; run one now for evidence.</CardDescription>
              </div>
              <Button onClick={runDrill} disabled={busy === "drill"} size="sm">
                {busy === "drill" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />} Run drill
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {drills.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded border p-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={d.status === "passed" ? "default" : d.status === "warning" ? "secondary" : "destructive"}>{d.status}</Badge>
                      <span className="text-muted-foreground">{d.drill_type}</span>
                      <span className="text-muted-foreground">{new Date(d.started_at).toLocaleString()}</span>
                    </div>
                    <div className="text-xs text-muted-foreground font-mono truncate max-w-xl">{d.checksum ?? "-"}</div>
                    {d.notes && <div className="text-xs text-muted-foreground">{d.notes}</div>}
                  </div>
                  <div className="text-xs text-muted-foreground">{d.duration_ms ?? "-"} ms</div>
                </div>
              ))}
              {drills.length === 0 && <p className="text-sm text-muted-foreground">No drills recorded yet.</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="failover">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Record failover drill</CardTitle>
                <CardDescription>Follow <code>docs/engineering/dr-failover-runbook.md</code>, then log the result.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>From region</Label><Input value={fo.from_region} onChange={(e) => setFo({ ...fo, from_region: e.target.value })} /></div>
                  <div><Label>To region</Label><Input value={fo.to_region} onChange={(e) => setFo({ ...fo, to_region: e.target.value })} /></div>
                  <div><Label>RTO (s)</Label><Input type="number" value={fo.rto_seconds} onChange={(e) => setFo({ ...fo, rto_seconds: Number(e.target.value) })} /></div>
                  <div><Label>RPO (s)</Label><Input type="number" value={fo.rpo_seconds} onChange={(e) => setFo({ ...fo, rpo_seconds: Number(e.target.value) })} /></div>
                </div>
                <div><Label>Notes</Label><Textarea rows={3} value={fo.notes} onChange={(e) => setFo({ ...fo, notes: e.target.value })} /></div>
                <Button onClick={recordFailover} disabled={busy === "fo"}>
                  {busy === "fo" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Log drill"}
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Recent events</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {events.map((e) => (
                  <div key={e.id} className="rounded border p-3 text-sm">
                    <div className="flex items-center gap-2">
                      <Badge>{e.status}</Badge>
                      <span className="font-mono">{e.from_region} → {e.to_region}</span>
                      <span className="text-xs text-muted-foreground">{new Date(e.started_at).toLocaleString()}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">RTO {e.rto_seconds ?? "-"}s | RPO {e.rpo_seconds ?? "-"}s</div>
                    {e.notes && <div className="text-xs">{e.notes}</div>}
                  </div>
                ))}
                {events.length === 0 && <p className="text-sm text-muted-foreground">No events yet.</p>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="scim">
          <Card>
            <CardHeader>
              <CardTitle>SCIM v2 rollout</CardTitle>
              <CardDescription>Enable for design-partner tenants first. SCIM base URL: <code>/functions/v1/scim/v2</code></CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {tenants.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded border p-3">
                  <div>
                    <div className="font-medium">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.slug}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">SCIM</span>
                    <Switch checked={t.scim_enabled} onCheckedChange={(v) => toggleScim(t.id, v)} />
                  </div>
                </div>
              ))}
              {tenants.length === 0 && <p className="text-sm text-muted-foreground">No tenants yet.</p>}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
