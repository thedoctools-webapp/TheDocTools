// Wave 5 | Realtime + SSE helpers for the Execution Engine.
// Realtime is the primary transport (Supabase channel `execution:{id}`);
// SSE is the fallback for HTTP-only clients (some server-to-server integrations).
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ExecutionRecord } from "@/lib/execution/types";

export interface ExecutionEventRow {
  id: string;
  event_type: string;
  payload: unknown;
  created_at: string;
}

export function useExecutionRealtime(id: string | undefined) {
  const [record, setRecord] = useState<ExecutionRecord | null>(null);
  const [events, setEvents] = useState<ExecutionEventRow[]>([]);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`execution:${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "tool_executions", filter: `id=eq.${id}` },
        (payload) => setRecord(payload.new as ExecutionRecord),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "execution_events", filter: `execution_id=eq.${id}` },
        (payload) => setEvents((prev) => [...prev, payload.new as ExecutionEventRow]),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "execution_stages", filter: `execution_id=eq.${id}` },
        (payload) => {
          const pct = (payload.new as { pct?: number } | null)?.pct;
          if (typeof pct === "number") setProgress(pct);
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id]);

  return { record, events, progress };
}

// SSE fallback for non-browser or firewalled clients.
export function openExecutionSSE(
  executionId: string,
  accessToken: string,
  onEvent: (e: ExecutionEventRow) => void,
): () => void {
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/execution-run/v1/executions/${executionId}/logs/stream`;
  const controller = new AbortController();
  (async () => {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "text/event-stream" },
      signal: controller.signal,
    });
    if (!res.body) return;
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      const parts = buf.split("\n\n");
      buf = parts.pop() ?? "";
      for (const chunk of parts) {
        const line = chunk.split("\n").find((l) => l.startsWith("data:"));
        if (!line) continue;
        try { onEvent(JSON.parse(line.slice(5).trim())); } catch { /* ignore */ }
      }
    }
  })().catch(() => { /* ignore aborts */ });
  return () => controller.abort();
}
