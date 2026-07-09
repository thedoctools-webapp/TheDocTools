// P20 admin moderation queue: pending blog comments + open community reports.
// Access enforced by AdminRoute wrapper + row-level policies on the tables.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { formatDistanceToNow } from "date-fns";
import { ShieldCheck, MessageSquare, Flag, Check, X } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  usePendingComments,
  useCommentModeration,
  useOpenReports,
  useReportResolution,
} from "@/hooks/useModeration";

export default function AdminModeration() {
  const comments = usePendingComments();
  const reports = useOpenReports();
  const modComment = useCommentModeration();
  const resolveReport = useReportResolution();
  const [notes, setNotes] = useState<Record<string, string>>({});

  const handleComment = (id: string, status: "approved" | "rejected") =>
    modComment.mutate(
      { id, status },
      {
        onSuccess: () => toast.success(status === "approved" ? "Comment approved" : "Comment rejected"),
        onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
      },
    );

  const handleReport = (id: string, status: "resolved" | "dismissed") =>
    resolveReport.mutate(
      { id, status, note: notes[id] },
      {
        onSuccess: () => {
          toast.success(status === "resolved" ? "Report resolved" : "Report dismissed");
          setNotes((n) => ({ ...n, [id]: "" }));
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
      },
    );

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Moderation Queue | DocTools Admin</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <Header />
      <main className="flex-1">
        <section className="border-b bg-muted/30">
          <div className="container max-w-5xl py-10">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-6 w-6 text-primary" />
              <h1 className="font-display text-3xl font-bold">Moderation queue</h1>
            </div>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              Review pending blog comments and open community reports. Actions are logged and cannot be undone from this screen.
            </p>
          </div>
        </section>

        <section className="container max-w-5xl py-10">
          <Tabs defaultValue="comments">
            <TabsList>
              <TabsTrigger value="comments" className="gap-2">
                <MessageSquare className="h-4 w-4" />
                Comments
                <Badge variant="secondary">{comments.data?.length ?? 0}</Badge>
              </TabsTrigger>
              <TabsTrigger value="reports" className="gap-2">
                <Flag className="h-4 w-4" />
                Reports
                <Badge variant="secondary">{reports.data?.length ?? 0}</Badge>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="comments" className="mt-6 space-y-4">
              {comments.isLoading ? (
                Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)
              ) : (comments.data?.length ?? 0) === 0 ? (
                <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  No pending comments. Nice, inbox zero.
                </p>
              ) : (
                comments.data!.map((c) => (
                  <Card key={c.id}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0">
                      <div>
                        <CardTitle className="text-sm font-mono">
                          <Link to={`/blog`} className="hover:underline">post {c.post_id.slice(0, 8)}</Link>
                        </CardTitle>
                        <CardDescription>
                          by {c.user_id.slice(0, 8)} | {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => handleComment(c.id, "rejected")}>
                          <X className="mr-1 h-4 w-4" /> Reject
                        </Button>
                        <Button size="sm" onClick={() => handleComment(c.id, "approved")}>
                          <Check className="mr-1 h-4 w-4" /> Approve
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="whitespace-pre-wrap rounded-lg border bg-muted/30 p-3 text-sm">{c.body}</p>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            <TabsContent value="reports" className="mt-6 space-y-4">
              {reports.isLoading ? (
                Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36 w-full" />)
              ) : (reports.data?.length ?? 0) === 0 ? (
                <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  No open reports.
                </p>
              ) : (
                reports.data!.map((r) => (
                  <Card key={r.id}>
                    <CardHeader className="flex flex-row items-start justify-between space-y-0">
                      <div>
                        <CardTitle className="text-sm">
                          <Badge variant="outline" className="mr-2 capitalize">{r.target_type}</Badge>
                          <span className="font-mono">{r.target_id.slice(0, 8)}</span>
                        </CardTitle>
                        <CardDescription>
                          reporter {r.reporter_id.slice(0, 8)} | {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                        </CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="whitespace-pre-wrap rounded-lg border bg-muted/30 p-3 text-sm">{r.reason}</p>
                      <Textarea
                        placeholder="Resolution note (optional)"
                        value={notes[r.id] ?? ""}
                        onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                        rows={2}
                      />
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => handleReport(r.id, "dismissed")}>
                          Dismiss
                        </Button>
                        <Button size="sm" onClick={() => handleReport(r.id, "resolved")}>
                          Resolve
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>
          </Tabs>
        </section>
      </main>
      <Footer />
    </div>
  );
}
