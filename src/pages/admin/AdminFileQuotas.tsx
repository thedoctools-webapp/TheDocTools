// Wave AI | Per-user storage quotas admin UI.
// Lists file_quota_usage joined with profiles, shows utilization,
// and lets admins raise/lower per-owner byte limits.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Helmet } from "react-helmet-async";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { HardDrive, Search, AlertTriangle } from "lucide-react";

type Row = {
  id: string;
  owner_id: string;
  bytes_used: number;
  bytes_limit: number;
  files_count: number;
  updated_at: string;
  email?: string | null;
  full_name?: string | null;
};

function fmtBytes(n: number) {
  if (!n) return "0 B";
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

function parseGb(input: string): number | null {
  const n = Number(input);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 1024 ** 3);
}

export default function AdminFileQuotas() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "file-quotas"],
    queryFn: async () => {
      // Every quota record is read in pages so the four totals are complete.
      const quotas = await readAllRows<any>("file_quota_usage", (lo, hi) =>
        supabase
          .from("file_quota_usage")
          .select("id,owner_id,bytes_used,bytes_limit,files_count,updated_at")
          .order("bytes_used", { ascending: false })
          .order("id", { ascending: true })
          .range(lo, hi),
      );
      const ids = Array.from(new Set(quotas.map((r) => r.owner_id)));
      const profiles: any[] = [];
      for (let i = 0; i < ids.length; i += 200) {
        const { data: part } = await supabase
          .from("profiles")
          .select("id,email,full_name")
          .in("id", ids.slice(i, i + 200));
        profiles.push(...(part ?? []));
      }
      const pmap = new Map(profiles.map((p: any) => [p.id, p]));
      return (quotas ?? []).map((r) => ({
        ...r,
        email: pmap.get(r.owner_id)?.email ?? null,
        full_name: pmap.get(r.owner_id)?.full_name ?? null,
      })) as Row[];
    },
    refetchInterval: 60_000,
  });

  const update = useMutation({
    mutationFn: async ({ id, bytes_limit }: { id: string; bytes_limit: number }) => {
      const { error } = await supabase
        .from("file_quota_usage")
        .update({ bytes_limit })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Quota updated" });
      qc.invalidateQueries({ queryKey: ["admin", "file-quotas"] });
    },
    onError: (e: Error) => toast({ title: "Update failed", description: e.message, variant: "destructive" }),
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    if (!needle) return data;
    return data.filter(
      (r) =>
        r.email?.toLowerCase().includes(needle) ||
        r.full_name?.toLowerCase().includes(needle) ||
        r.owner_id.toLowerCase().includes(needle),
    );
  }, [data, q]);

  const totals = useMemo(() => {
    const used = (data ?? []).reduce((s, r) => s + Number(r.bytes_used || 0), 0);
    const limit = (data ?? []).reduce((s, r) => s + Number(r.bytes_limit || 0), 0);
    const over = (data ?? []).filter((r) => r.bytes_limit > 0 && r.bytes_used > r.bytes_limit * 0.9).length;
    return { used, limit, over, users: data?.length ?? 0 };
  }, [data]);

  return (
    <>
      <Helmet>
        <title>File Quotas | Admin</title>
        <meta name="description" content="Per-user storage quota administration." />
      </Helmet>
      <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <HardDrive className="h-6 w-6 text-primary" /> File Quotas
          </h1>
          <p className="text-muted-foreground text-sm">Manage per-user storage limits and monitor utilization.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Users tracked</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{totals.users}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Total used</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{fmtBytes(totals.used)}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground">Total limit</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{fmtBytes(totals.limit)}</CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-xs text-muted-foreground flex items-center gap-1"><AlertTriangle className="h-3 w-3" />Near/over cap</CardTitle></CardHeader><CardContent className="text-2xl font-bold">{totals.over}</CardContent></Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle>Per-user quotas</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email / name / id" className="pl-8" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Files</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Limit (GB)</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((r) => {
                    const pct = r.bytes_limit > 0 ? Math.min(100, Math.round((r.bytes_used / r.bytes_limit) * 100)) : 0;
                    const over = pct >= 90;
                    return (
                      <TableRow key={r.id}>
                        <TableCell>
                          <div className="font-medium">{r.full_name || r.email || r.owner_id.slice(0, 8)}</div>
                          <div className="text-xs text-muted-foreground">{r.email ?? r.owner_id}</div>
                        </TableCell>
                        <TableCell>{r.files_count}</TableCell>
                        <TableCell className="min-w-[220px]">
                          <div className="flex items-center gap-2">
                            <Progress value={pct} className="h-2 flex-1" />
                            <span className={`text-xs w-28 text-right ${over ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                              {fmtBytes(r.bytes_used)} / {fmtBytes(r.bytes_limit)}
                            </span>
                          </div>
                          {over && <Badge variant="destructive" className="mt-1">{pct}%</Badge>}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            step="0.1"
                            min="0"
                            className="w-24"
                            defaultValue={(r.bytes_limit / 1024 ** 3).toFixed(2)}
                            onChange={(e) => setEdits((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            disabled={!edits[r.id] || update.isPending}
                            onClick={() => {
                              const bytes = parseGb(edits[r.id] ?? "");
                              if (bytes == null) {
                                toast({ title: "Invalid value", variant: "destructive" });
                                return;
                              }
                              update.mutate({ id: r.id, bytes_limit: bytes });
                            }}
                          >
                            Save
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-6">No matching rows.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
