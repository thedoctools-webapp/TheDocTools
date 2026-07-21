// Volume 12 | Admin compliance console.
// Tabs: Evidence bundle export (SOC 2), DSR queue with admin transitions,
// Legal holds, Subprocessors, Residency snapshot. All actions call trust-api
// / compliance-bundle edge functions and are audited server-side.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, ShieldCheck, Gavel, Server, Users, Loader2 } from "lucide-react";

type Row = Record<string, any>;

export default function AdminCompliance() {
  return (
    <main className="container max-w-6xl py-10">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight">Compliance & Trust</h1>
        <p className="mt-2 text-muted-foreground">
          SOC 2 evidence bundle, DSR queue, legal holds, subprocessors, and residency posture.
        </p>
      </header>
      <Tabs defaultValue="bundle">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="bundle"><ShieldCheck className="mr-2 h-4 w-4" />Bundle</TabsTrigger>
          <TabsTrigger value="dsr"><Users className="mr-2 h-4 w-4" />DSR</TabsTrigger>
          <TabsTrigger value="holds"><Gavel className="mr-2 h-4 w-4" />Holds</TabsTrigger>
          <TabsTrigger value="subprocessors">Subprocessors</TabsTrigger>
          <TabsTrigger value="residency"><Server className="mr-2 h-4 w-4" />Residency</TabsTrigger>
        </TabsList>
        <TabsContent value="bundle"><BundleTab /></TabsContent>
        <TabsContent value="dsr"><DsrTab /></TabsContent>
        <TabsContent value="holds"><HoldsTab /></TabsContent>
        <TabsContent value="subprocessors"><SubprocessorsTab /></TabsContent>
        <TabsContent value="residency"><ResidencyTab /></TabsContent>
      </Tabs>
    </main>
  );
}

function BundleTab() {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Row | null>(null);
  const [last, setLast] = useState<Row | null>(null);
  const [history, setHistory] = useState<Row[]>([]);

  const loadHistory = async () => {
    const { data } = await supabase.from("evidence_artifacts")
      .select("id, summary, collected_at, payload")
      .eq("artifact_type", "soc2_bundle")
      .order("collected_at", { ascending: false }).limit(20);
    setHistory((data ?? []) as Row[]);
  };
  useEffect(() => { void loadHistory(); }, []);

  const doPreview = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("compliance-bundle", { method: "GET" });
      if (error) throw error;
      setPreview(data as Row);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const doExport = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("compliance-bundle", { method: "POST" });
      if (error) throw error;
      setLast(data as Row);
      toast.success("Bundle exported");
      await loadHistory();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="text-lg">SOC 2 evidence bundle</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Assembles evidence artifacts, active subprocessors, active legal holds, 90-day DSR stats,
          and residency posture into a signed JSON bundle for auditors.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={doPreview} disabled={busy}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Preview
          </Button>
          <Button onClick={doExport} disabled={busy}>
            <Download className="mr-2 h-4 w-4" />Export & store
          </Button>
        </div>
        {last?.signed_url && (
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div>Exported: <code>{last.path}</code></div>
            <a className="text-primary underline" href={last.signed_url} target="_blank" rel="noreferrer">
              Download signed URL (1h)
            </a>
          </div>
        )}
        {preview && (
          <pre className="max-h-72 overflow-auto rounded-md border bg-muted/30 p-3 text-xs">
            {JSON.stringify({
              generated_at: preview.generated_at,
              controls: preview.controls?.by_control,
              dsr: preview.dsr && { total: preview.dsr.total, by_status: preview.dsr.by_status },
              residency: preview.residency,
              subprocessors_count: preview.subprocessors?.length,
              active_legal_holds: preview.legal_holds?.active?.length,
            }, null, 2)}
          </pre>
        )}
        <div>
          <h3 className="font-semibold text-sm mb-2">Recent exports</h3>
          <Table>
            <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Summary</TableHead><TableHead>Path</TableHead></TableRow></TableHeader>
            <TableBody>
              {history.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{new Date(r.collected_at).toLocaleString()}</TableCell>
                  <TableCell>{r.summary}</TableCell>
                  <TableCell><code className="text-xs">{r.payload?.path}</code></TableCell>
                </TableRow>
              ))}
              {history.length === 0 && (
                <TableRow><TableCell colSpan={3} className="text-muted-foreground text-sm">No bundles yet.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

const DSR_NEXT: Record<string, string[]> = {
  pending_verification: ["verified", "rejected"],
  verified: ["in_progress", "rejected"],
  in_progress: ["completed", "failed"],
};

function DsrTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("dsr_requests").select("*")
      .order("requested_at", { ascending: false }).limit(200);
    setRows((data ?? []) as Row[]);
    setLoading(false);
  };
  useEffect(() => { void load(); }, []);

  const transition = async (id: string, status: string) => {
    const { data, error } = await supabase.functions.invoke(`trust-api/dsr/${id}/transition`, {
      method: "POST", body: { status },
    });
    if (error || (data as any)?.error) {
      toast.error((error?.message ?? (data as any)?.error) as string);
      return;
    }
    toast.success(`Moved to ${status}`);
    await load();
  };
  const sendVerify = async (id: string) => {
    const { error } = await supabase.functions.invoke("dsr-verify/send", {
      method: "POST", body: { request_id: id },
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Verification email sent");
  };

  return (
    <Card className="mt-4">
      <CardHeader><CardTitle className="text-lg">Data-subject requests</CardTitle></CardHeader>
      <CardContent>
        {loading ? <div className="text-muted-foreground">Loading…</div> : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead><TableHead>Kind</TableHead><TableHead>Status</TableHead>
                <TableHead>Requested</TableHead><TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.subject_email}</TableCell>
                  <TableCell><Badge variant="outline">{r.kind}</Badge></TableCell>
                  <TableCell><Badge>{r.status}</Badge></TableCell>
                  <TableCell className="text-xs">{new Date(r.requested_at).toLocaleString()}</TableCell>
                  <TableCell className="space-x-2">
                    {r.status === "pending_verification" && (
                      <Button size="sm" variant="outline" onClick={() => sendVerify(r.id)}>Send verify email</Button>
                    )}
                    {(DSR_NEXT[r.status] ?? []).map((s) => (
                      <Button key={s} size="sm" variant="secondary" onClick={() => transition(r.id, s)}>
                        → {s}
                      </Button>
                    ))}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-muted-foreground text-sm">No requests.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function HoldsTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [form, setForm] = useState({ scope: "", subject_id: "", reason: "", citation: "" });
  const load = async () => {
    const { data } = await supabase.from("legal_holds").select("*")
      .order("created_at", { ascending: false }).limit(100);
    setRows((data ?? []) as Row[]);
  };
  useEffect(() => { void load(); }, []);
  const place = async () => {
    if (!form.scope || !form.reason) { toast.error("Scope and reason required"); return; }
    const { error } = await supabase.functions.invoke("trust-api/legal-holds", {
      method: "POST", body: form,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Hold placed"); setForm({ scope: "", subject_id: "", reason: "", citation: "" }); await load();
  };
  const release = async (id: string) => {
    const reason = prompt("Release reason?") ?? "";
    if (!reason) return;
    const { error } = await supabase.functions.invoke(`trust-api/legal-holds/${id}/release`, {
      method: "POST", body: { reason },
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Released"); await load();
  };
  return (
    <div className="mt-4 space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-lg">Place legal hold</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div><Label>Scope</Label><Input value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} placeholder="e.g. user:abc123 or tenant:acme" /></div>
          <div><Label>Subject ID (optional)</Label><Input value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} /></div>
          <div className="md:col-span-2"><Label>Reason</Label><Textarea rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
          <div className="md:col-span-2"><Label>Legal citation (optional)</Label><Input value={form.citation} onChange={(e) => setForm({ ...form, citation: e.target.value })} /></div>
          <Button className="md:col-span-2" onClick={place}>Place hold</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">Active & recent holds</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Scope</TableHead><TableHead>Reason</TableHead><TableHead>State</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.scope}</TableCell>
                  <TableCell className="text-xs">{r.reason}</TableCell>
                  <TableCell>{r.released_at ? <Badge variant="outline">released</Badge> : <Badge>active</Badge>}</TableCell>
                  <TableCell>
                    {!r.released_at && <Button size="sm" variant="destructive" onClick={() => release(r.id)}>Release</Button>}
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 && <TableRow><TableCell colSpan={4} className="text-muted-foreground text-sm">None.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function SubprocessorsTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [form, setForm] = useState({ name: "", purpose: "", region: "us", website: "" });
  const load = async () => {
    const { data } = await supabase.from("subprocessors").select("*").order("name");
    setRows((data ?? []) as Row[]);
  };
  useEffect(() => { void load(); }, []);
  const add = async () => {
    if (!form.name || !form.purpose) { toast.error("Name and purpose required"); return; }
    const notice_scheduled_at = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const { error } = await (supabase as any).from("subprocessors").insert({ ...form, notice_scheduled_at });
    if (error) { toast.error(error.message); return; }
    toast.success("Subprocessor added (30-day notice scheduled)");
    setForm({ name: "", purpose: "", region: "us", website: "" });
    await load();
  };
  return (
    <div className="mt-4 space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-lg">Add subprocessor</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Purpose</Label><Input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></div>
          <div>
            <Label>Region</Label>
            <Select value={form.region} onValueChange={(v) => setForm({ ...form, region: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="us">US</SelectItem>
                <SelectItem value="eu">EU</SelectItem>
                <SelectItem value="ap">AP</SelectItem>
                <SelectItem value="global">Global</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Website</Label><Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
          <Button className="md:col-span-2" onClick={add}>Add (schedules 30-day notice)</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">Current subprocessors</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Purpose</TableHead><TableHead>Region</TableHead><TableHead>Website</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id ?? r.name}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell className="text-xs">{r.purpose}</TableCell>
                  <TableCell><Badge variant="outline">{r.region}</Badge></TableCell>
                  <TableCell className="text-xs">{r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="text-primary underline">link</a> : "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function ResidencyTab() {
  const [tenants, setTenants] = useState<Row[]>([]);
  const load = async () => {
    const { data } = await supabase.from("tenants").select("id, slug, name, region, status").order("name");
    setTenants((data ?? []) as Row[]);
  };
  useEffect(() => { void load(); }, []);
  const setRegion = async (id: string, region: string) => {
    const { error } = await (supabase as any).from("tenants").update({ region }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success(`Region set to ${region.toUpperCase()}`); await load();
  };
  const counts = tenants.reduce<Record<string, number>>((a, t) => {
    const r = (t.region ?? "us").toLowerCase();
    a[r] = (a[r] ?? 0) + 1;
    return a;
  }, {});
  return (
    <div className="mt-4 space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-lg">Residency posture</CardTitle></CardHeader>
        <CardContent className="flex gap-3 flex-wrap">
          {["us", "eu", "ap"].map((r) => (
            <div key={r} className="rounded-lg border bg-card p-4 min-w-[120px]">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">{r}</div>
              <div className="mt-1 text-2xl font-bold">{counts[r] ?? 0}</div>
              <div className="text-xs text-muted-foreground">tenants</div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">Tenants</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Tenant</TableHead><TableHead>Status</TableHead><TableHead>Region</TableHead></TableRow></TableHeader>
            <TableBody>
              {tenants.map((t) => (
                <TableRow key={t.id}>
                  <TableCell><div className="font-medium">{t.name}</div><div className="text-xs text-muted-foreground">{t.slug}</div></TableCell>
                  <TableCell><Badge variant="outline">{t.status}</Badge></TableCell>
                  <TableCell>
                    <Select value={(t.region ?? "us").toLowerCase()} onValueChange={(v) => setRegion(t.id, v)}>
                      <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="us">US</SelectItem>
                        <SelectItem value="eu">EU</SelectItem>
                        <SelectItem value="ap">AP</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
