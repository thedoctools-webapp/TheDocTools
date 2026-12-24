// Wave AG | DAM expiring-share-link analytics.
// Wave AH | Adds bulk-revoke for expired links + per-row revoke actions.
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Helmet } from "react-helmet-async";
import { Share2, Clock, Ban, Download, AlertTriangle, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";

type Share = {
  id: string;
  file_id: string;
  permission: string;
  expires_at: string | null;
  max_downloads: number | null;
  download_count: number;
  revoked_at: string | null;
  created_at: string;
};

function classify(s: Share, now: number) {
  if (s.revoked_at) return "revoked";
  if (s.expires_at && new Date(s.expires_at).getTime() < now) return "expired";
  if (s.max_downloads != null && s.download_count >= s.max_downloads) return "exhausted";
  return "active";
}

export default function AdminShareAnalytics() {
  const qc = useQueryClient();
  const [bulking, setBulking] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "share-analytics"],
    queryFn: async () => {
      // Every share link is read in pages so counts and download totals are complete.
      return readAllRows<Share>("file_shares", (lo, hi) =>
        (supabase as any)
          .from("file_shares")
          .select("id,file_id,permission,expires_at,max_downloads,download_count,revoked_at,created_at")
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(lo, hi),
      );
    },
    refetchInterval: 30_000,
  });

  const revokeOne = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("file_shares")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Share revoked");
      qc.invalidateQueries({ queryKey: ["admin", "share-analytics"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stats = useMemo(() => {
    const now = Date.now();
    const rows = data ?? [];
    const byStatus = { active: 0, expired: 0, revoked: 0, exhausted: 0 } as Record<string, number>;
    let downloads = 0;
    const soon: Share[] = [];
    const cleanupable: Share[] = [];
    for (const s of rows) {
      const c = classify(s, now);
      byStatus[c]++;
      downloads += s.download_count || 0;
      if (s.expires_at && !s.revoked_at) {
        const t = new Date(s.expires_at).getTime();
        if (t > now && t - now < 72 * 3600 * 1000) soon.push(s);
      }
      if (!s.revoked_at && (c === "expired" || c === "exhausted")) cleanupable.push(s);
    }
    const top = [...rows].sort((a, b) => b.download_count - a.download_count).slice(0, 10);
    return {
      total: rows.length,
      byStatus,
      downloads,
      soon: soon.sort((a, b) => (a.expires_at! < b.expires_at! ? -1 : 1)).slice(0, 10),
      top,
      cleanupable,
    };
  }, [data]);

  const bulkCleanup = async () => {
    if (!stats.cleanupable.length) return;
    if (!confirm(`Revoke ${stats.cleanupable.length} expired/exhausted share link(s)?`)) return;
    setBulking(true);
    try {
      const ids = stats.cleanupable.map((s) => s.id);
      for (let i = 0; i < ids.length; i += 200) {
        const { error } = await supabase
          .from("file_shares")
          .update({ revoked_at: new Date().toISOString() })
          .in("id", ids.slice(i, i + 200));
        if (error) throw error;
      }
      toast.success(`Revoked ${ids.length} share link(s)`);
      qc.invalidateQueries({ queryKey: ["admin", "share-analytics"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBulking(false);
    }
  };

  if (isLoading) {
    return <div className="p-6"><Skeleton className="h-96 w-full" /></div>;
  }

  return (
    <div className="p-6 space-y-6">
      <Helmet>
        <title>Share Link Analytics | Admin</title>
        <meta name="description" content="Analytics for expiring file share links: active, expired, revoked, and usage." />
      </Helmet>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold">Share Link Analytics</h1>
          <p className="text-muted-foreground">
            Expiring shareable links across the file platform. Last 1,000 shares.
          </p>
        </div>
        <Button
          variant="destructive"
          onClick={bulkCleanup}
          disabled={bulking || stats.cleanupable.length === 0}
        >
          {bulking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
          Cleanup expired ({stats.cleanupable.length})
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Kpi icon={<Share2 className="h-4 w-4" />} label="Total shares" value={stats.total} />
        <Kpi icon={<Share2 className="h-4 w-4 text-primary" />} label="Active" value={stats.byStatus.active} />
        <Kpi icon={<Clock className="h-4 w-4 text-amber-500" />} label="Expired" value={stats.byStatus.expired} />
        <Kpi icon={<Ban className="h-4 w-4 text-destructive" />} label="Revoked" value={stats.byStatus.revoked} />
        <Kpi icon={<Download className="h-4 w-4" />} label="Downloads" value={stats.downloads} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            Expiring in the next 72 hours
          </CardTitle>
        </CardHeader>
        <CardContent>
          {stats.soon.length === 0 ? (
            <p className="text-sm text-muted-foreground">No links expiring soon.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Permission</TableHead>
                  <TableHead>Downloads</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.soon.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">
                      <Link to={`/files/${s.file_id}`} className="hover:underline">{s.file_id.slice(0, 8)}</Link>
                    </TableCell>
                    <TableCell><Badge variant="outline">{s.permission}</Badge></TableCell>
                    <TableCell>{s.download_count}{s.max_downloads != null && ` / ${s.max_downloads}`}</TableCell>
                    <TableCell>{new Date(s.expires_at!).toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => revokeOne.mutate(s.id)}
                        disabled={revokeOne.isPending}
                      >
                        <Ban className="h-3.5 w-3.5 mr-1" /> Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Top links by downloads</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>File</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Downloads</TableHead>
                <TableHead>Cap</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.top.map((s) => {
                const status = classify(s, Date.now());
                const canRevoke = !s.revoked_at;
                return (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">
                      <Link to={`/files/${s.file_id}`} className="hover:underline">{s.file_id.slice(0, 8)}</Link>
                    </TableCell>
                    <TableCell><Badge variant={status === "active" ? "default" : "secondary"}>{status}</Badge></TableCell>
                    <TableCell>{s.download_count}</TableCell>
                    <TableCell>{s.max_downloads ?? "-"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      {canRevoke && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => revokeOne.mutate(s.id)}
                          disabled={revokeOne.isPending}
                        >
                          <Ban className="h-3.5 w-3.5 mr-1" /> Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div>
        <div className="text-2xl font-bold mt-1">{value.toLocaleString()}</div>
      </CardContent>
    </Card>
  );
}
