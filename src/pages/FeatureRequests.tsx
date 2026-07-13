import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronUp } from "lucide-react";

type Req = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: string;
  vote_count: number | null;
  created_at: string;
};

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export default function FeatureRequests() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["feature-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_requests")
        .select("id, title, slug, description, status, vote_count, created_at")
        .order("vote_count", { ascending: false, nullsFirst: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as Req[];
    },
  });

  const { data: myVotes } = useQuery({
    queryKey: ["feature-request-votes", user?.id],
    queryFn: async () => {
      if (!user) return new Set<string>();
      const { data, error } = await supabase
        .from("feature_request_votes")
        .select("request_id")
        .eq("user_id", user.id);
      if (error) throw error;
      return new Set((data ?? []).map((r: { request_id: string }) => r.request_id));
    },
    enabled: !!user,
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in to submit");
      if (!title.trim()) throw new Error("Title required");
      const { error } = await supabase.from("feature_requests").insert({
        author_id: user.id,
        title: title.trim(),
        slug: `${slugify(title)}-${Date.now().toString(36)}`,
        description: description.trim() || null,
        status: "open",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Request posted");
      setTitle("");
      setDescription("");
      qc.invalidateQueries({ queryKey: ["feature-requests"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleVote = useMutation({
    mutationFn: async ({ id, voted }: { id: string; voted: boolean }) => {
      if (!user) throw new Error("Sign in to vote");
      if (voted) {
        const { error } = await supabase
          .from("feature_request_votes")
          .delete()
          .eq("request_id", id)
          .eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("feature_request_votes")
          .insert({ request_id: id, user_id: user.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feature-requests"] });
      qc.invalidateQueries({ queryKey: ["feature-request-votes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <main className="container mx-auto px-4 py-10 max-w-4xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Feature Requests</h1>
        <p className="text-muted-foreground">Suggest ideas and vote on what to build next.</p>
      </header>

      {user && (
        <Card className="mb-8">
          <CardHeader><CardTitle className="text-lg">Post an idea</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="t">Title</Label>
              <Input id="t" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What should we build?" />
            </div>
            <div>
              <Label htmlFor="d">Details (optional)</Label>
              <Textarea id="d" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <Button onClick={() => create.mutate()} disabled={create.isPending || !title.trim()}>
              Submit
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : (
        <div className="space-y-3">
          {(data ?? []).map((r) => {
            const voted = myVotes?.has(r.id) ?? false;
            return (
              <Card key={r.id}>
                <CardContent className="p-4 flex items-start gap-4">
                  <Button
                    variant={voted ? "default" : "outline"}
                    size="sm"
                    className="flex-col h-auto py-2 px-3 min-w-16"
                    onClick={() => toggleVote.mutate({ id: r.id, voted })}
                    disabled={!user || toggleVote.isPending}
                  >
                    <ChevronUp className="w-4 h-4" />
                    <span className="text-xs font-mono">{r.vote_count ?? 0}</span>
                  </Button>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold">{r.title}</h3>
                      <Badge variant="secondary" className="text-xs">{r.status}</Badge>
                    </div>
                    {r.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-3">{r.description}</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {data && data.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">No requests yet. Be the first!</div>
          )}
        </div>
      )}
    </main>
  );
}
