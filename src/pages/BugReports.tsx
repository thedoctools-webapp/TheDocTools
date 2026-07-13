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

export default function BugReports() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState("medium");
  const [url, setUrl] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["bugs", "mine", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("bug_reports")
        .select("id, title, description, severity, status, url, created_at")
        .eq("reporter_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []) as Bug[];
    },
    enabled: !!user,
  });

  const submit = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in to submit a bug");
      if (!title.trim() || !description.trim()) throw new Error("Title and description are required");
      const { error } = await supabase.from("bug_reports").insert({
        reporter_id: user.id,
        title: title.trim(),
        description: description.trim(),
        severity,
        status: "open",
        url: url.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Bug report submitted");
      setTitle("");
      setDescription("");
      setUrl("");
      setSeverity("medium");
      qc.invalidateQueries({ queryKey: ["bugs"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <main className="container mx-auto px-4 py-10 max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Report a bug</h1>
        <p className="text-muted-foreground">Help us improve by reporting issues you run into.</p>
      </header>

      <Card className="mb-8">
        <CardHeader><CardTitle className="text-lg">New report</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="t">Title</Label>
            <Input id="t" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short summary" />
          </div>
          <div>
            <Label htmlFor="d">Description</Label>
            <Textarea id="d" rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Steps to reproduce, expected vs. actual" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="s">Severity</Label>
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger id="s"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="u">URL (optional)</Label>
              <Input id="u" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
            </div>
          </div>
          <Button onClick={() => submit.mutate()} disabled={submit.isPending || !user}>
            {user ? "Submit report" : "Sign in to submit"}
          </Button>
        </CardContent>
      </Card>

      <h2 className="text-xl font-semibold mb-3">Your reports</h2>
      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : (
        <div className="space-y-3">
          {(data ?? []).map((b) => (
            <Card key={b.id}>
              <CardHeader className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{b.title}</CardTitle>
                  <div className="flex gap-1">
                    <Badge variant="outline">{b.severity}</Badge>
                    <Badge variant={b.status === "open" ? "default" : "secondary"}>{b.status}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="py-2 text-sm text-muted-foreground line-clamp-2">
                {b.description}
              </CardContent>
            </Card>
          ))}
          {data && data.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">No reports yet.</div>
          )}
        </div>
      )}
    </main>
  );
}
