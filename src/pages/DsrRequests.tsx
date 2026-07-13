import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type DsrRequest = {
  id: string;
  kind: string;
  status: string;
  notes: string | null;
  requested_at: string;
  completed_at: string | null;
};

export default function DsrRequests() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [kind, setKind] = useState("access");
  const [notes, setNotes] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["dsr", "mine", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("dsr_requests")
        .select("id, kind, status, notes, requested_at, completed_at")
        .eq("subject_user_id", user.id)
        .order("requested_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as DsrRequest[];
    },
    enabled: !!user,
  });

  const submit = useMutation({
    mutationFn: async () => {
      if (!user?.email) throw new Error("Sign in required");
      const { error } = await supabase.from("dsr_requests").insert({
        subject_email: user.email,
        subject_user_id: user.id,
        kind,
        status: "pending",
        notes: notes.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Request submitted");
      setNotes("");
      qc.invalidateQueries({ queryKey: ["dsr"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <main className="container mx-auto px-4 py-10 max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Data Requests</h1>
        <p className="text-muted-foreground">
          Access, export, or delete the personal data we hold about you.
        </p>
      </header>

      <Card className="mb-8">
        <CardHeader><CardTitle className="text-lg">New request</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label htmlFor="k">Type</Label>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger id="k"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="access">Access my data</SelectItem>
                <SelectItem value="export">Export my data</SelectItem>
                <SelectItem value="deletion">Delete my account</SelectItem>
                <SelectItem value="rectification">Correct my data</SelectItem>
                <SelectItem value="restriction">Restrict processing</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="n">Notes (optional)</Label>
            <Textarea id="n" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <Button onClick={() => submit.mutate()} disabled={submit.isPending || !user}>
            {user ? "Submit request" : "Sign in to submit"}
          </Button>
        </CardContent>
      </Card>

      <h2 className="text-xl font-semibold mb-3">Your requests</h2>
      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : (
        <div className="space-y-2">
          {(data ?? []).map((r) => (
            <Card key={r.id}>
              <CardContent className="p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize">{r.kind}</span>
                    <Badge variant={r.status === "completed" ? "default" : "secondary"}>{r.status}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Requested {new Date(r.requested_at).toLocaleString()}
                    {r.completed_at && <> | Completed {new Date(r.completed_at).toLocaleString()}</>}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {data && data.length === 0 && (
            <div className="text-center py-6 text-muted-foreground">No requests yet.</div>
          )}
        </div>
      )}
    </main>
  );
}
