// Wave L | Admin: pending AI agent tool approvals.
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface Approval {
  id: string;
  run_id: string;
  agent_id: string;
  tool_name: string;
  tool_input: Record<string, unknown>;
  status: string;
  requested_by: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decision_notes: string | null;
  created_at: string;
}

export default function AdminAiApprovals() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["ai-agent-approvals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_agent_approvals")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as Approval[];
    },
    refetchInterval: 15_000,
  });

  const decide = useMutation({
    mutationFn: async (v: { id: string; status: "approved" | "rejected"; notes?: string }) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("ai_agent_approvals").update({
        status: v.status,
        decided_by: u.user?.id ?? null,
        decided_at: new Date().toISOString(),
        decision_notes: v.notes ?? null,
      }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: (_r, v) => {
      toast.success(`Tool ${v.status}`);
      qc.invalidateQueries({ queryKey: ["ai-agent-approvals"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const resume = useMutation({
    mutationFn: async (runId: string) => {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-agent-resume`;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ run_id: runId }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error ?? "resume_failed");
      }
      return resp.json();
    },
    onSuccess: () => {
      toast.success("Run resumed");
      qc.invalidateQueries({ queryKey: ["ai-agent-approvals"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-6">
      <SEOHead title="AI Tool Approvals" description="Human-in-the-loop approvals for agent tool calls." />
      <div>
        <h1 className="text-3xl font-bold">AI Tool Approvals</h1>
        <p className="text-muted-foreground">Human-in-the-loop review for agent tool calls that require sign-off.</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading|</p>
      ) : data.length === 0 ? (
        <Card className="p-6 text-sm text-muted-foreground">No approval requests.</Card>
      ) : (
        <div className="space-y-3">
          {data.map((a) => (
            <Card key={a.id} className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={a.status === "pending" ? "default" : a.status === "approved" ? "secondary" : "destructive"}>
                      {a.status}
                    </Badge>
                    <span className="font-mono text-sm">{a.tool_name}</span>
                    <span className="text-xs text-muted-foreground">
                      run {a.run_id.slice(0, 8)} | {new Date(a.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
                {a.status === "pending" && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => decide.mutate({ id: a.id, status: "approved" })}>
                      Approve
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => decide.mutate({ id: a.id, status: "rejected" })}>
                      Reject
                    </Button>
                  </div>
                )}
                {(a.status === "approved" || a.status === "rejected") && (
                  <Button size="sm" variant="outline" onClick={() => resume.mutate(a.run_id)} disabled={resume.isPending}>
                    Resume run
                  </Button>
                )}
              </div>
              <pre className="rounded bg-muted p-2 text-xs overflow-auto max-h-48">
                {JSON.stringify(a.tool_input, null, 2)}
              </pre>
              {a.decision_notes && <p className="text-xs text-muted-foreground">Notes: {a.decision_notes}</p>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
