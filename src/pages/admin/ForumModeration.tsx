import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { EyeOff, Check, X, Lock, ExternalLink, Flag } from "lucide-react";
import { Link } from "react-router-dom";

type Report = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  created_at: string;
  reporter_id: string;
  resolution_note: string | null;
  resolved_at: string | null;
};

type TargetPreview =
  | { kind: "thread"; id: string; title: string; slug: string; author_id: string; status: string; body: string }
  | { kind: "post"; id: string; body: string; thread_id: string; author_id: string; status: string; thread_slug?: string }
  | { kind: "missing" };

const STATUS_TABS = ["pending", "actioned", "dismissed"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

function useReportTargets(reports: Report[]) {
  const threadIds = reports.filter((r) => r.target_type === "thread").map((r) => r.target_id);
  const postIds = reports.filter((r) => r.target_type === "post").map((r) => r.target_id);

  return useQuery({
    queryKey: ["admin", "forum-report-targets", threadIds.join(","), postIds.join(",")],
    enabled: reports.length > 0,
    queryFn: async () => {
      const map = new Map<string, TargetPreview>();
      if (threadIds.length) {
        const { data } = await supabase
          .from("forum_threads")
          .select("id, title, slug, author_id, status, body")
          .in("id", threadIds);
        for (const t of data ?? []) {
          map.set(t.id, { kind: "thread", ...t });
        }
      }
      if (postIds.length) {
        const { data } = await supabase
          .from("forum_posts")
          .select("id, body, thread_id, author_id, status")
          .in("id", postIds);
        const threadLookup = new Map<string, string>();
        const parentThreadIds = Array.from(new Set((data ?? []).map((p) => p.thread_id)));
        if (parentThreadIds.length) {
          const { data: threads } = await supabase
            .from("forum_threads")
            .select("id, slug")
            .in("id", parentThreadIds);
          for (const t of threads ?? []) threadLookup.set(t.id, t.slug);
        }
        for (const p of data ?? []) {
          map.set(p.id, { kind: "post", ...p, thread_slug: threadLookup.get(p.thread_id) });
        }
      }
      for (const r of reports) {
        if (!map.has(r.target_id)) map.set(r.target_id, { kind: "missing" });
      }
      return map;
    },
  });
}

export default function ForumModeration() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<StatusTab>("pending");

  const { data: reports, isLoading } = useQuery({
    queryKey: ["admin", "forum-reports", tab],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_reports")
        .select("id, target_type, target_id, reason, status, created_at, reporter_id, resolution_note, resolved_at")
        .eq("status", tab)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as Report[];
    },
  });

  const { data: targets } = useReportTargets(reports ?? []);

  const { data: counts } = useQuery({
    queryKey: ["admin", "forum-reports", "counts"],
    queryFn: async () => {
      const out: Record<string, number> = { pending: 0, actioned: 0, dismissed: 0 };
      await Promise.all(
        STATUS_TABS.map(async (s) => {
          const { count } = await supabase
            .from("forum_reports")
            .select("id", { count: "exact", head: true })
            .eq("status", s);
          out[s] = count ?? 0;
        }),
      );
      return out;
    },
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "forum-reports"] });
  };

  const writeAudit = async (action: string, entity_type: string, entity_id: string, diff: Record<string, unknown>) => {
    await supabase.from("audit_logs").insert([{
      action,
      entity_type,
      entity_id,
      actor_id: user?.id ?? null,
      diff: diff as never,
    }]);
  };

  const resolve = useMutation({
    mutationFn: async ({ id, status, note, target_type, target_id }: { id: string; status: string; note?: string; target_type?: string; target_id?: string }) => {
      const { error } = await supabase
        .from("forum_reports")
        .update({
          status,
          resolution_note: note ?? null,
          resolved_by: user?.id ?? null,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
      await writeAudit(`forum_report.${status}`, "forum_report", id, { note, target_type, target_id });
    },
    onSuccess: () => {
      toast.success("Report resolved");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const hideTarget = useMutation({
    mutationFn: async ({ target }: { target: TargetPreview }) => {
      if (target.kind === "thread") {
        const { error } = await supabase.from("forum_threads").update({ status: "hidden" }).eq("id", target.id);
        if (error) throw error;
        await writeAudit("forum_thread.hidden", "forum_thread", target.id, { title: target.title });
      } else if (target.kind === "post") {
        const { error } = await supabase.from("forum_posts").update({ status: "hidden" }).eq("id", target.id);
        if (error) throw error;
        await writeAudit("forum_post.hidden", "forum_post", target.id, { thread_id: target.thread_id });
      }
    },
    onSuccess: () => {
      toast.success("Target hidden");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const lockThread = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const { error } = await supabase.from("forum_threads").update({ is_locked: true }).eq("id", id);
      if (error) throw error;
      await writeAudit("forum_thread.locked", "forum_thread", id, {});
    },
    onSuccess: () => {
      toast.success("Thread locked");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <main className="container mx-auto px-4 py-10 max-w-5xl">
      <header className="mb-6 flex items-center gap-3">
        <Flag className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Forum Moderation Queue</h1>
          <p className="text-muted-foreground">Triage user reports and act on offending content.</p>
        </div>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as StatusTab)}>
        <TabsList>
          {STATUS_TABS.map((s) => (
            <TabsTrigger key={s} value={s} className="capitalize">
              {s}
              {counts?.[s] != null && (
                <Badge variant="secondary" className="ml-2">
                  {counts[s]}
                </Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {STATUS_TABS.map((s) => (
          <TabsContent key={s} value={s} className="mt-4">
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-32 w-full" />
                ))}
              </div>
            ) : (reports ?? []).length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                No {s} reports.
              </div>
            ) : (
              <div className="space-y-3">
                {(reports ?? []).map((r) => {
                  const target = targets?.get(r.target_id);
                  return (
                    <Card key={r.id}>
                      <CardHeader className="py-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="capitalize">
                              {r.target_type}
                            </Badge>
                            <span className="font-mono text-xs text-muted-foreground">
                              {r.target_id.slice(0, 8)}
                            </span>
                            {target?.kind !== "missing" && target && "status" in target && target.status === "hidden" && (
                              <Badge variant="destructive">hidden</Badge>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {new Date(r.created_at).toLocaleString()}
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent className="py-2 space-y-3">
                        <div>
                          <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
                            Reason
                          </div>
                          <p className="text-sm">{r.reason}</p>
                        </div>

                        {target?.kind === "thread" && (
                          <div className="rounded border p-3 bg-muted/30 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-medium text-sm">{target.title}</div>
                              <Link
                                to={`/community/${target.slug}`}
                                className="text-xs inline-flex items-center gap-1 text-primary hover:underline"
                                target="_blank"
                                rel="noreferrer"
                              >
                                Open <ExternalLink className="h-3 w-3" />
                              </Link>
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-3 whitespace-pre-wrap">
                              {target.body}
                            </p>
                          </div>
                        )}
                        {target?.kind === "post" && (
                          <div className="rounded border p-3 bg-muted/30 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs text-muted-foreground">Reply excerpt</div>
                              {target.thread_slug && (
                                <Link
                                  to={`/community/${target.thread_slug}`}
                                  className="text-xs inline-flex items-center gap-1 text-primary hover:underline"
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Open thread <ExternalLink className="h-3 w-3" />
                                </Link>
                              )}
                            </div>
                            <p className="text-sm line-clamp-4 whitespace-pre-wrap">{target.body}</p>
                          </div>
                        )}
                        {target?.kind === "missing" && (
                          <p className="text-xs text-muted-foreground italic">Target no longer exists.</p>
                        )}

                        {r.resolution_note && (
                          <p className="text-xs text-muted-foreground">
                            <strong>Resolution:</strong> {r.resolution_note}
                          </p>
                        )}

                        {r.status === "pending" && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {target && target.kind !== "missing" && "status" in target && target.status !== "hidden" && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() =>
                                  hideTarget.mutate(
                                    { target },
                                    {
                                      onSuccess: () =>
                                        resolve.mutate({ id: r.id, status: "actioned", note: "Content hidden" }),
                                    },
                                  )
                                }
                              >
                                <EyeOff className="h-3 w-3 mr-1" /> Hide + action
                              </Button>
                            )}
                            {target?.kind === "thread" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  lockThread.mutate(
                                    { id: target.id },
                                    {
                                      onSuccess: () =>
                                        resolve.mutate({ id: r.id, status: "actioned", note: "Thread locked" }),
                                    },
                                  )
                                }
                              >
                                <Lock className="h-3 w-3 mr-1" /> Lock + action
                              </Button>
                            )}
                            <Button
                              size="sm"
                              onClick={() => resolve.mutate({ id: r.id, status: "actioned" })}
                            >
                              <Check className="h-3 w-3 mr-1" /> Mark actioned
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => resolve.mutate({ id: r.id, status: "dismissed" })}
                            >
                              <X className="h-3 w-3 mr-1" /> Dismiss
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </main>
  );
}
