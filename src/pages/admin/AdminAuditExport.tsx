// Wave BN | Admin console for audit export + SIEM streaming
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Download, Trash2, Copy, Send } from "lucide-react";
import { PushConnectorsCard } from "@/components/admin/PushConnectorsCard";

type SiemToken = {
  id: string;
  name: string;
  token_prefix: string;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

type Job = {
  id: string;
  format: string;
  range_start: string;
  range_end: string;
  row_count: number | null;
  bytes: number | null;
  created_at: string;
};

export default function AdminAuditExport() {
  const now = new Date();
  const weekAgo = new Date(Date.now() - 7 * 86400_000);
  const [rangeStart, setRangeStart] = useState(weekAgo.toISOString().slice(0, 16));
  const [rangeEnd, setRangeEnd] = useState(now.toISOString().slice(0, 16));
  const [format, setFormat] = useState<"csv" | "json" | "ndjson">("ndjson");
  const [entityType, setEntityType] = useState("");
  const [exporting, setExporting] = useState(false);
  const [tokens, setTokens] = useState<SiemToken[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [newTokenName, setNewTokenName] = useState("");
  const [freshToken, setFreshToken] = useState<string | null>(null);

  async function loadAll() {
    const [{ data: t }, { data: j }] = await Promise.all([
      supabase.from("siem_tokens").select("*").order("created_at", { ascending: false }),
      supabase.from("audit_export_jobs").select("*").order("created_at", { ascending: false }).limit(25),
    ]);
    setTokens((t as SiemToken[]) ?? []);
    setJobs((j as Job[]) ?? []);
  }
  useEffect(() => { loadAll(); }, []);

  async function runExport() {
    setExporting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/audit-export`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({
            format,
            range_start: new Date(rangeStart).toISOString(),
            range_end: new Date(rangeEnd).toISOString(),
            entity_type: entityType || undefined,
          }),
        },
      );
      if (!res.ok) throw new Error(await res.text());
      const rows = res.headers.get("X-Row-Count");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `audit-${rangeStart.slice(0, 10)}_${rangeEnd.slice(0, 10)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${rows} rows`);
      loadAll();
    } catch (e: any) {
      toast.error(e.message ?? "Export failed");
    } finally {
      setExporting(false);
    }
  }

  async function mintToken() {
    if (!newTokenName.trim()) return;
    const raw = "sk_siem_" + crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    const hash = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("siem_tokens").insert({
      name: newTokenName.trim(),
      token_hash: hash,
      token_prefix: raw.slice(0, 12),
      created_by: user!.id,
    });
    if (error) { toast.error(error.message); return; }
    setFreshToken(raw);
    setNewTokenName("");
    loadAll();
  }

  async function revoke(id: string) {
    const { error } = await supabase.from("siem_tokens")
      .update({ revoked_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Token revoked"); loadAll(); }
  }

  const streamUrl = `https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/siem-stream?since=${encodeURIComponent(weekAgo.toISOString())}&limit=1000`;

  return (
    <div className="container mx-auto max-w-6xl space-y-8 p-6">
      <header>
        <h1 className="text-3xl font-semibold">Audit Export & SIEM</h1>
        <p className="text-sm text-muted-foreground">
          Export audit logs for compliance archives, or stream them into Splunk, Datadog, or Elastic.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Export audit logs</CardTitle>
          <CardDescription>Download a point-in-time snapshot as CSV, JSON, or NDJSON.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
          <div>
            <Label>Start</Label>
            <Input type="datetime-local" value={rangeStart} onChange={(e) => setRangeStart(e.target.value)} />
          </div>
          <div>
            <Label>End</Label>
            <Input type="datetime-local" value={rangeEnd} onChange={(e) => setRangeEnd(e.target.value)} />
          </div>
          <div>
            <Label>Format</Label>
            <Select value={format} onValueChange={(v) => setFormat(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ndjson">NDJSON (SIEM)</SelectItem>
                <SelectItem value="json">JSON</SelectItem>
                <SelectItem value="csv">CSV</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Entity type (optional)</Label>
            <Input value={entityType} onChange={(e) => setEntityType(e.target.value)} placeholder="e.g. team" />
          </div>
          <div className="md:col-span-4">
            <Button onClick={runExport} disabled={exporting}>
              <Download className="mr-2 h-4 w-4" />
              {exporting ? "Exporting..." : "Export"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>SIEM streaming tokens</CardTitle>
          <CardDescription>
            Bearer-token endpoint for pull collectors. Use with{" "}
            <code className="rounded bg-muted px-1 text-xs">?since=&lt;ISO&gt;</code> and paginate via the{" "}
            <code className="rounded bg-muted px-1 text-xs">X-Next-Cursor</code> response header.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border bg-muted/40 p-3 font-mono text-xs break-all">
            {streamUrl}
            <Button
              variant="ghost" size="sm" className="ml-2"
              onClick={() => { navigator.clipboard.writeText(streamUrl); toast.success("Copied"); }}
            >
              <Copy className="h-3 w-3" />
            </Button>
          </div>

          <div className="flex gap-2">
            <Input
              placeholder="Token name (e.g. splunk-prod)"
              value={newTokenName}
              onChange={(e) => setNewTokenName(e.target.value)}
            />
            <Button onClick={mintToken}>Create token</Button>
          </div>

          {freshToken && (
            <div className="rounded-md border border-primary/50 bg-primary/5 p-3">
              <p className="text-xs font-semibold text-primary">Copy this token now | it will not be shown again</p>
              <div className="mt-2 flex items-center gap-2">
                <code className="flex-1 break-all rounded bg-background p-2 font-mono text-xs">{freshToken}</code>
                <Button
                  size="sm" variant="outline"
                  onClick={() => { navigator.clipboard.writeText(freshToken); toast.success("Copied"); }}
                >
                  <Copy className="h-3 w-3" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setFreshToken(null)}>Dismiss</Button>
              </div>
            </div>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Prefix</TableHead>
                <TableHead>Last used</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tokens.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No tokens yet.</TableCell></TableRow>
              )}
              {tokens.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>{t.name}</TableCell>
                  <TableCell className="font-mono text-xs">{t.token_prefix}…</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {t.last_used_at ? new Date(t.last_used_at).toLocaleString() : "never"}
                  </TableCell>
                  <TableCell>
                    {t.revoked_at
                      ? <span className="text-xs text-destructive">revoked</span>
                      : <span className="text-xs text-primary">active</span>}
                  </TableCell>
                  <TableCell>
                    {!t.revoked_at && (
                      <Button size="sm" variant="ghost" onClick={() => revoke(t.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <PushConnectorsCard />


      <Card>
        <CardHeader>
          <CardTitle>Recent exports</CardTitle>
          <CardDescription>Immutable ledger of who exported what and when.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Format</TableHead>
                <TableHead>Range</TableHead>
                <TableHead>Rows</TableHead>
                <TableHead>Bytes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No exports yet.</TableCell></TableRow>
              )}
              {jobs.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="text-xs">{new Date(j.created_at).toLocaleString()}</TableCell>
                  <TableCell><span className="rounded bg-muted px-2 py-0.5 text-xs uppercase">{j.format}</span></TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(j.range_start).toLocaleDateString()} → {new Date(j.range_end).toLocaleDateString()}
                  </TableCell>
                  <TableCell>{j.row_count?.toLocaleString() ?? "-"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {j.bytes ? `${(j.bytes / 1024).toFixed(1)} KB` : "-"}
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
