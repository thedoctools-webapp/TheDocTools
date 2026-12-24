// Wave P | /admin/errors — Sentry-style error triage over `error_groups`.
// Read-only list with filters (level, service, resolved) plus resolve/reopen actions.
import { useEffect, useMemo, useState } from "react";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

type Row = {
  id: string;
  fingerprint: string;
  message: string;
  level: string;
  service: string | null;
  event_count: number;
  first_seen_at: string;
  last_seen_at: string;
  resolved_at: string | null;
  sample: unknown;
};

export default function AdminErrorGroups() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [level, setLevel] = useState<string>("all");
  const [status, setStatus] = useState<"open" | "resolved" | "all">("open");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Row | null>(null);

  const load = async () => {
    setLoading(true);
    // Every matching group is read in pages so the three totals are complete.
    let data: Row[] = [];
    try {
      data = await readAllRows<Row>("error_groups", (lo, hi) => {
        let query: any = supabase
          .from("error_groups")
          .select("id, fingerprint, message, level, service, event_count, first_seen_at, last_seen_at, resolved_at, sample")
          .order("last_seen_at", { ascending: false })
          .order("id", { ascending: true });
        if (level !== "all") query = query.eq("level", level);
        if (status === "open") query = query.is("resolved_at", null);
        if (status === "resolved") query = query.not("resolved_at", "is", null);
        return query.range(lo, hi);
      });
    } catch (e) {
      toast.error(`Totals unavailable: ${(e as Error).message}`);
    }
    setRows(data);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [level, status]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) =>
      r.message.toLowerCase().includes(needle) ||
      (r.service ?? "").toLowerCase().includes(needle) ||
      r.fingerprint.toLowerCase().includes(needle)
    );
  }, [rows, q]);

  const totals = useMemo(() => ({
    groups: rows.length,
    events: rows.reduce((s, r) => s + (r.event_count ?? 0), 0),
    unresolved: rows.filter((r) => !r.resolved_at).length,
  }), [rows]);

  const setResolved = async (row: Row, resolved: boolean) => {
    const { error } = await supabase
      .from("error_groups")
      .update({ resolved_at: resolved ? new Date().toISOString() : null })
      .eq("id", row.id);
    if (error) return toast.error(error.message);
    toast.success(resolved ? "Marked resolved" : "Reopened");
    load();
  };

  return (
    <div className="container max-w-7xl py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-heading font-bold">Error triage</h1>
        <p className="text-muted-foreground">Grouped errors from `log-drain`. Fingerprints roll up recurring failures.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardHeader><CardTitle className="text-sm">Groups</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{totals.groups}</CardContent></Card>
        <Card><CardHeader><CardTitle className="text-sm">Events</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{totals.events.toLocaleString()}</CardContent></Card>
        <Card><CardHeader><CardTitle className="text-sm">Unresolved</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{totals.unresolved}</CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="mr-auto">Recent groups</CardTitle>
            <Input placeholder="Search message, service, fingerprint" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All levels</SelectItem>
                <SelectItem value="error">error</SelectItem>
                <SelectItem value="critical">critical</SelectItem>
                <SelectItem value="warn">warn</SelectItem>
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="all">All</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>Refresh</Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No error groups match the current filters.</p>
          ) : (
            <div className="divide-y">
              {filtered.slice(0, 200).map((r) => (
                <div key={r.id} className="py-3 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={r.level === "critical" ? "destructive" : r.level === "error" ? "destructive" : "secondary"}>{r.level}</Badge>
                      {r.service && <Badge variant="outline">{r.service}</Badge>}
                      {r.resolved_at && <Badge variant="outline" className="text-emerald-600 border-emerald-600">resolved</Badge>}
                      <span className="text-xs text-muted-foreground">×{r.event_count.toLocaleString()}</span>
                      <span className="text-xs text-muted-foreground">last {new Date(r.last_seen_at).toLocaleString()}</span>
                    </div>
                    <div className="mt-1 text-sm font-medium truncate">{r.message}</div>
                    <div className="text-xs font-mono text-muted-foreground truncate">{r.fingerprint}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setSelected(r)}>Details</Button>
                    {r.resolved_at ? (
                      <Button variant="outline" size="sm" onClick={() => setResolved(r, false)}>Reopen</Button>
                    ) : (
                      <Button variant="default" size="sm" onClick={() => setResolved(r, true)}>Resolve</Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {selected && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base truncate">Sample payload | {selected.message}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</Button>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="text-xs bg-muted rounded p-3 overflow-auto max-h-96">
{JSON.stringify(selected.sample ?? {}, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
