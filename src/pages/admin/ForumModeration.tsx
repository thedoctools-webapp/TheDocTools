import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

type Report = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  created_at: string;
};

export default function ForumModeration() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "forum-reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_reports")
        .select("id, target_type, target_id, reason, status, created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as Report[];
    },
  });

  const resolve = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("forum_reports")
        .update({
          status,
          resolved_by: user?.id ?? null,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Report resolved");
      qc.invalidateQueries({ queryKey: ["admin", "forum-reports"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <main className="container mx-auto px-4 py-10 max-w-4xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Forum Moderation</h1>
        <p className="text-muted-foreground">Review pending user reports.</p>
      </header>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : (
        <div className="space-y-3">
          {(data ?? []).map((r) => (
            <Card key={r.id}>
              <CardHeader className="py-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{r.target_type}</Badge>
                    <span className="font-mono text-xs text-muted-foreground">{r.target_id.slice(0, 12)}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString()}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="py-2 space-y-3">
                <p className="text-sm">{r.reason}</p>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => resolve.mutate({ id: r.id, status: "actioned" })}>Action taken</Button>
                  <Button size="sm" variant="secondary" onClick={() => resolve.mutate({ id: r.id, status: "dismissed" })}>Dismiss</Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {data && data.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">No pending reports.</div>
          )}
        </div>
      )}
    </main>
  );
}
