// High-level convenience hook that ties together:
//   create execution -> subscribe realtime -> poll result -> return typed data
//
// Handles cache hits (200 with `cached:true`), terminal statuses, and cancel.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { executionClient } from "@/lib/execution/client";
import { useExecutionRealtime } from "@/hooks/useExecutionRealtime";
import type { ExecutionRecord } from "@/lib/execution/types";

interface RunInput {
  toolSlug: string;
  params: Record<string, unknown>;
  toolVersion?: string;
  priority?: "realtime" | "high" | "normal" | "low" | "batch";
  idempotencyKey?: string;
  tenantId?: string;
}

interface RunState {
  execution: ExecutionRecord | null;
  status: string | null;
  result: unknown;
  error: unknown;
  cached: boolean;
  loading: boolean;
}

const TERMINAL = new Set(["succeeded", "failed", "canceled", "dead_lettered", "timed_out"]);

export function useEngineTool() {
  const [state, setState] = useState<RunState>({
    execution: null, status: null, result: null, error: null, cached: false, loading: false,
  });

  const patch = useCallback((p: Partial<RunState>) => setState((s) => ({ ...s, ...p })), []);

  const refreshResult = useCallback(async (id: string | null) => {
    if (!id) return;
    try {
      const res = await executionClient.result(id);
      patch({ status: res.status, result: res.result_ref, error: res.error, loading: false });
    } catch (e) {
      patch({ error: e, loading: false });
    }
  }, [patch]);

  const rt = useExecutionRealtime(state.execution?.id);
  useEffect(() => {
    if (rt.record) patch({ status: rt.record.status });
    const last = rt.events[rt.events.length - 1];
    if (last) {
      const short = last.event_type.replace("execution.", "");
      if (TERMINAL.has(short)) void refreshResult(state.execution?.id ?? null);
    }
  }, [rt.record, rt.events, patch, state.execution?.id, refreshResult]);

  const run = useCallback(async (input: RunInput) => {
    patch({ loading: true, error: null, result: null, cached: false, status: "queued" });
    try {
      const exec = await executionClient.create({
        tool_slug: input.toolSlug,
        tool_version: input.toolVersion,
        params: input.params,
        priority: input.priority,
        tenant_id: input.tenantId,
        idempotencyKey: input.idempotencyKey,
      });
      patch({ execution: exec, status: exec.status });

      // Cache-hit short-circuit: server returns status=succeeded + cached:true
      const anyExec = exec as ExecutionRecord & { cached?: boolean; result?: unknown };
      if (anyExec.cached || exec.status === "succeeded") {
        patch({
          cached: !!anyExec.cached,
          result: anyExec.result ?? exec.result_ref ?? null,
          loading: false,
        });
        return exec;
      }
      return exec;
    } catch (e: any) {
      const detail = e?.context?.body ? await tryParse(e.context.body) : e?.message;
      patch({ error: detail ?? e, loading: false });
      toast.error("Execution failed to start", { description: String(detail ?? e?.message ?? e) });
      throw e;
    }
  }, [patch]);

  const cancel = useCallback(async () => {
    if (!state.execution?.id) return;
    await executionClient.cancel(state.execution.id);
  }, [state.execution?.id]);

  // Fallback: if realtime never fires within 30s but status is running, poll once.
  useEffect(() => {
    if (!state.execution?.id || !state.status || TERMINAL.has(state.status)) return;
    const t = setTimeout(() => void refreshResult(state.execution?.id ?? null), 30_000);
    return () => clearTimeout(t);
  }, [state.execution?.id, state.status, refreshResult]);

  return { ...state, run, cancel };
}

async function tryParse(body: unknown) {
  if (typeof body === "string") { try { return JSON.parse(body); } catch { return body; } }
  return body;
}
