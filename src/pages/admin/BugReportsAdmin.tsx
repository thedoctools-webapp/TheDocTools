import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

type Bug = {
  id: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  url: string | null;
  created_at: string;
};

const STATUSES = ["open", "triaged", "in_progress", "resolved", "wontfix", "duplicate"] as const;

export default function BugReportsAdmin() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "bugs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bug_reports")
        .select("id, title, description, severity, status, url, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as Bug[];
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("bug_reports")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Status updated");
      qc.invalidateQueries({ queryKey: ["admin", "bugs"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <main className="container mx-auto px-4 py-10 max-w-5xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Bug Reports</h1>
        <p className="text-muted-foreground">Triage and resolve user-submitted issues.</p>
      </header>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : (
        <div className="space-y-3">
          {(data ?? []).map((b) => (
            <Card key={b.id}>
              <CardHeader className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <CardTitle className="text-base">{b.title}</CardTitle>
                    <div className="text-xs text-muted-foreground mt-1">
                      {new Date(b.created_at).toLocaleString()}
                      {b.url && <> | <a href={b.url} className="underline" target="_blank" rel="noreferrer">source</a></>}
                    </div>
                  </div>
                  <Badge variant="outline">{b.severity}</Badge>
                </div>
              </CardHeader>
              <CardContent className="py-2 space-y-3">
                <p className="text-sm whitespace-pre-wrap">{b.description}</p>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Status:</span>
                  <Select value={b.status} onValueChange={(v) => update.mutate({ id: b.id, status: v })}>
                    <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          ))}
          {data && data.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">No bug reports.</div>
          )}
        </div>
      )}
    </main>
  );
}
