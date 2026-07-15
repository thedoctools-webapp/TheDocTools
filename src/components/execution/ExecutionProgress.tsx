// Wave 1 (post-approval) | Live stage stepper for engine-backed tool runs.
// Reads `execution_stages` via Supabase Realtime (same channel powering
// `useExecutionRealtime`) and renders a compact vertical timeline.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Check, Loader2, X, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

interface StageRow {
  id: string;
  stage: string;
  status: "running" | "succeeded" | "failed";
  pct: number;
  message: string | null;
  started_at: string;
  ended_at: string | null;
}

interface Props {
  executionId: string | null | undefined;
  className?: string;
}

const STAGE_LABELS: Record<string, string> = {
  validate: "Validate input",
  download: "Fetch source",
  process: "Process",
  upload: "Store result",
  finalize: "Finalize",
};

export function ExecutionProgress({ executionId, className }: Props) {
  const [stages, setStages] = useState<StageRow[]>([]);

  useEffect(() => {
    if (!executionId) {
      setStages([]);
      return;
    }
    let active = true;

    void (async () => {
      const { data } = await supabase
        .from("execution_stages")
        .select("id, stage, status, pct, message, started_at, ended_at")
        .eq("execution_id", executionId)
        .order("started_at", { ascending: true });
      if (active && data) setStages(data as StageRow[]);
    })();

    const channel = supabase
      .channel(`execution-stages:${executionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "execution_stages", filter: `execution_id=eq.${executionId}` },
        (payload) => {
          setStages((prev) => {
            const next = [...prev];
            const row = payload.new as StageRow;
            const idx = next.findIndex((s) => s.id === row.id);
            if (idx >= 0) next[idx] = row; else next.push(row);
            return next.sort((a, b) => a.started_at.localeCompare(b.started_at));
          });
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [executionId]);

  if (!executionId || stages.length === 0) return null;

  return (
    <ol className={cn("space-y-2 text-sm", className)} aria-label="Execution progress">
      {stages.map((s) => (
        <li key={s.id} className="flex items-start gap-2">
          <StageIcon status={s.status} />
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="font-medium">
                {STAGE_LABELS[s.stage] ?? s.stage}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">{s.pct}%</span>
            </div>
            {s.message && (
              <p className="text-xs text-muted-foreground mt-0.5">{s.message}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function StageIcon({ status }: { status: StageRow["status"] }) {
  if (status === "running") return <Loader2 className="size-4 mt-0.5 animate-spin text-primary" />;
  if (status === "succeeded") return <Check className="size-4 mt-0.5 text-green-500" />;
  if (status === "failed") return <X className="size-4 mt-0.5 text-destructive" />;
  return <Circle className="size-4 mt-0.5 text-muted-foreground" />;
}
