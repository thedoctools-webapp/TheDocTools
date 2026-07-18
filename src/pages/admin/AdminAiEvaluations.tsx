// Wave F | Admin: prompt evaluations (run a prompt against a dataset).
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface Prompt { id: string; slug: string; version: number; is_active: boolean; }
interface Dataset { id: string; slug: string; name: string; }
interface Evaluation {
  id: string;
  prompt_version_id: string;
  dataset_id: string;
  score: number | null;
  status: string;
  error: string | null;
  breakdown: any;
  created_at: string;
  finished_at: string | null;
}

export default function AdminAiEvaluations() {
  const qc = useQueryClient();
  const [promptId, setPromptId] = useState("");
  const [datasetId, setDatasetId] = useState("");
  const [running, setRunning] = useState(false);

  const { data: prompts = [] } = useQuery({
    queryKey: ["ai-prompts-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_prompts")
        .select("id, slug, version, is_active")
        .order("slug").order("version", { ascending: false });
      if (error) throw error;
      return data as Prompt[];
    },
  });

  const { data: datasets = [] } = useQuery({
    queryKey: ["ai-eval-datasets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_eval_datasets")
        .select("id, slug, name").order("slug");
      if (error) throw error;
      return data as Dataset[];
    },
  });

  const { data: evals = [], isLoading } = useQuery({
    queryKey: ["ai-evaluations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_evaluations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as Evaluation[];
    },
    refetchInterval: 5000,
  });

  const run = useMutation({
    mutationFn: async () => {
      setRunning(true);
      const { data, error } = await supabase.functions.invoke("evaluate-prompt", {
        body: { prompt_id: promptId, dataset_id: datasetId },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Score ${((data.score ?? 0) * 100).toFixed(1)}% over ${data.count} rows`);
      qc.invalidateQueries({ queryKey: ["ai-evaluations"] });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => setRunning(false),
  });

  const promptLabel = (id: string) => {
    const p = prompts.find((x) => x.id === id);
    return p ? `${p.slug} v${p.version}` : id.slice(0, 8);
  };
  const datasetLabel = (id: string) => datasets.find((d) => d.id === id)?.slug ?? id.slice(0, 8);

  return (
    <div className="container mx-auto py-8 space-y-6">
      <SEOHead title="AI Evaluations | Admin" description="Run prompt evaluations against datasets." />
      <div>
        <h1 className="text-3xl font-bold">Prompt Evaluations</h1>
        <p className="text-muted-foreground">
          Score a prompt version against a dataset. Rows can carry an <code>expected</code> field for token-overlap scoring.
        </p>
      </div>

      <Card className="p-4 grid gap-4 md:grid-cols-[1fr_1fr_auto] items-end">
        <div>
          <Label>Prompt</Label>
          <Select value={promptId} onValueChange={setPromptId}>
            <SelectTrigger><SelectValue placeholder="Select prompt" /></SelectTrigger>
            <SelectContent>
              {prompts.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.slug} v{p.version}{p.is_active ? " (active)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Dataset</Label>
          <Select value={datasetId} onValueChange={setDatasetId}>
            <SelectTrigger><SelectValue placeholder="Select dataset" /></SelectTrigger>
            <SelectContent>
              {datasets.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name || d.slug}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={() => run.mutate()}
          disabled={!promptId || !datasetId || running}
        >
          {running ? "Running..." : "Run evaluation"}
        </Button>
      </Card>

      <div className="space-y-3">
        <h2 className="text-xl font-semibold">Recent evaluations</h2>
        {isLoading && <p>Loading...</p>}
        {evals.map((e) => (
          <Card key={e.id} className="p-4 space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant={
                  e.status === "completed" ? "default" :
                  e.status === "failed" ? "destructive" : "secondary"
                }>{e.status}</Badge>
                <span className="font-mono text-sm">{promptLabel(e.prompt_version_id)}</span>
                <span className="text-muted-foreground text-sm">against</span>
                <span className="font-mono text-sm">{datasetLabel(e.dataset_id)}</span>
              </div>
              <div className="text-right">
                {e.score !== null && (
                  <div className="text-2xl font-bold">
                    {(Number(e.score) * 100).toFixed(1)}%
                  </div>
                )}
                <div className="text-xs text-muted-foreground">
                  {new Date(e.created_at).toLocaleString()}
                </div>
              </div>
            </div>
            {e.error && <p className="text-sm text-destructive">{e.error}</p>}
            {e.breakdown?.count && (
              <p className="text-xs text-muted-foreground">
                {e.breakdown.count} rows | model {e.breakdown.model}
              </p>
            )}
          </Card>
        ))}
        {evals.length === 0 && !isLoading && (
          <p className="text-muted-foreground">No evaluations yet.</p>
        )}
      </div>
    </div>
  );
}
