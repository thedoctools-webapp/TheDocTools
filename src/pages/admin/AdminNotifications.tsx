import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { RefreshCw, RotateCcw, X, PlayCircle } from "lucide-react";

type JobStatus = "queued" | "sending" | "sent" | "failed" | "skipped";
type Job = {
  id: string;
  user_id: string | null;
  template_slug: string;
  channel: string;
  recipient: string | null;
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  scheduled_for: string;
  sent_at: string | null;
  last_error: string | null;
  created_at: string;
};

const STATUS_TONE: Record<JobStatus, string> = {
  queued: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  sending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  sent: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  failed: "bg-red-500/15 text-red-300 border-red-500/30",
  skipped: "bg-muted text-muted-foreground border-border",
};

export default function AdminNotifications() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<JobStatus | "all">("failed");
  const [search, setSearch] = useState("");

  const { data: rows = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin-notification-jobs", status, search],
    queryFn: async () => {
      let q = supabase
        .from("notification_dispatch_jobs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (status !== "all") q = q.eq("status", status);
      if (search.trim()) q = q.or(`template_slug.ilike.%${search}%,recipient.ilike.%${search}%`);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Job[];
    },
  });

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    for (const r of rows) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [rows]);

  const retry = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notification_dispatch_jobs")
        .update({ status: "queued", attempts: 0, last_error: null, scheduled_for: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Requeued" });
      qc.invalidateQueries({ queryKey: ["admin-notification-jobs"] });
    },
    onError: (e: any) => toast({ title: "Retry failed", description: e.message, variant: "destructive" }),
  });

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notification_dispatch_jobs")
        .update({ status: "skipped", last_error: "cancelled_by_admin" })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Cancelled" });
      qc.invalidateQueries({ queryKey: ["admin-notification-jobs"] });
    },
    onError: (e: any) => toast({ title: "Cancel failed", description: e.message, variant: "destructive" }),
  });

  const kick = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.functions.invoke("notification-dispatch", { body: { trigger: "admin" } });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Dispatcher kicked" });
      qc.invalidateQueries({ queryKey: ["admin-notification-jobs"] });
    },
    onError: (e: any) => toast({ title: "Kick failed", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="container max-w-7xl py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Notification Queue</h1>
          <p className="text-muted-foreground mt-1">
            Inspect dispatch jobs, retry failures, and trigger the dispatcher.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button size="sm" onClick={() => kick.mutate()} disabled={kick.isPending}>
            <PlayCircle className="h-4 w-4 mr-2" /> Run dispatcher
          </Button>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap items-center">
        <Select value={status} onValueChange={(v) => setStatus(v as JobStatus | "all")}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="queued">Queued</SelectItem>
            <SelectItem value="sending">Sending</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
            <SelectItem value="skipped">Skipped</SelectItem>
          </SelectContent>
        </Select>
        <Input
          placeholder="Search template or recipient"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-72"
        />
        <div className="flex gap-2 text-xs text-muted-foreground">
          {(["queued", "sending", "sent", "failed", "skipped"] as JobStatus[]).map((s) => (
            <span key={s}>{s}: <strong className="text-foreground">{counts[s] ?? 0}</strong></span>
          ))}
        </div>
      </div>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Status</TableHead>
              <TableHead>Template</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Recipient</TableHead>
              <TableHead>Attempts</TableHead>
              <TableHead>Scheduled</TableHead>
              <TableHead>Last error</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            )}
            {!isLoading && rows.length === 0 && (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No jobs.</TableCell></TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <Badge variant="outline" className={STATUS_TONE[r.status]}>{r.status}</Badge>
                </TableCell>
                <TableCell className="font-mono text-xs">{r.template_slug}</TableCell>
                <TableCell>{r.channel}</TableCell>
                <TableCell className="max-w-[220px] truncate">{r.recipient ?? "-"}</TableCell>
                <TableCell>{r.attempts}/{r.max_attempts}</TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {new Date(r.scheduled_for).toLocaleString()}
                </TableCell>
                <TableCell className="max-w-[280px] truncate text-xs text-red-300">
                  {r.last_error ?? ""}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex gap-1 justify-end">
                    {(r.status === "failed" || r.status === "skipped") && (
                      <Button size="sm" variant="ghost" onClick={() => retry.mutate(r.id)} disabled={retry.isPending}>
                        <RotateCcw className="h-4 w-4" />
                      </Button>
                    )}
                    {(r.status === "queued" || r.status === "sending") && (
                      <Button size="sm" variant="ghost" onClick={() => cancel.mutate(r.id)} disabled={cancel.isPending}>
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
