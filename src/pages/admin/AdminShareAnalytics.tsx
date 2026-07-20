// Wave AG | DAM expiring-share-link analytics.
// Aggregates public.file_shares to show active/expired/revoked link volume,
// downloads consumed vs cap, top links by usage, and imminent expirations.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Helmet } from "react-helmet-async";
import { Share2, Clock, Ban, Download, AlertTriangle } from "lucide-react";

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
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "share-analytics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("file_shares")
        .select("id,file_id,permission,expires_at,max_downloads,download_count,revoked_at,created_at")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as Share[];
    },
    refetchInterval: 30_000,
  });

  const stats = useMemo(() => {
    const now = Date.now();
    const rows = data ?? [];
    const byStatus = { active: 0, expired: 0, revoked: 0, exhausted: 0 } as Record<string, number>;
    let downloads = 0;
    let capped = 0;
    let capTotal = 0;
    const soon: Share[] = [];
    for (const s of rows) {
      byStatus[classify(s, now)]++;
      downloads += s.download_count || 0;
      if (s.max_downloads != null) {
        capped++;
        capTotal += s.max_downloads;
      }
      if (s.expires_at && !s.revoked_at) {
        const t = new Date(s.expires_at).getTime();
        if (t > now && t - now < 72 * 3600 * 1000) soon.push(s);
      }
    }
    const top = [...rows].sort((a, b) => b.download_count - a.download_count).slice(0, 10);
    return {
      total: rows.length,
      byStatus,
      downloads,
      capped,
      capTotal,
      soon: soon.sort((a, b) => (a.expires_at! < b.expires_at! ? -1 : 1)).slice(0, 10),
      top,
    };
  }, [data]);

  if (isLoading) {
    return <div className="p-6"><Skeleton className="h-96 w-full" /></div>;
  }

  return (
    <div className="p-6 space-y-6">
      <Helmet>
        <title>Share Link Analytics | Admin</title>
        <meta name="description" content="Analytics for expiring file share links: active, expired, revoked, and usage." />
      </Helmet>

      <div>
        <h1 className="text-3xl font-bold">Share Link Analytics</h1>
        <p className="text-muted-foreground">
          Expiring shareable links across the file platform. Last 1,000 shares.
        </p>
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.top.map((s) => {
                const status = classify(s, Date.now());
                return (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">
                      <Link to={`/files/${s.file_id}`} className="hover:underline">{s.file_id.slice(0, 8)}</Link>
                    </TableCell>
                    <TableCell><Badge variant={status === "active" ? "default" : "secondary"}>{status}</Badge></TableCell>
                    <TableCell>{s.download_count}</TableCell>
                    <TableCell>{s.max_downloads ?? "-"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</TableCell>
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
