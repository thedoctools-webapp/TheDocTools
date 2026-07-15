// React hooks for the Execution Engine.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { executionClient } from "@/lib/execution/client";
import type { ExecutionCreateRequest, ExecutionRecord } from "@/lib/execution/types";

export function useCreateExecution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ExecutionCreateRequest & { idempotencyKey?: string }) =>
      executionClient.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["executions"] }),
  });
}

export function useExecution(id: string | undefined, opts: { poll?: boolean } = {}) {
  return useQuery<ExecutionRecord>({
    queryKey: ["executions", id],
    queryFn: () => executionClient.get(id!),
    enabled: !!id,
    refetchInterval: (q) => {
      if (!opts.poll) return false;
      const s = q.state.data?.status;
      return s && !["succeeded", "failed", "canceled", "dead_lettered", "timed_out"].includes(s) ? 1500 : false;
    },
  });
}

export function useExecutionResult(id: string | undefined) {
  return useQuery({
    queryKey: ["executions", id, "result"],
    queryFn: () => executionClient.result(id!),
    enabled: !!id,
  });
}

export function useExecutionLogs(id: string | undefined) {
  return useQuery({
    queryKey: ["executions", id, "logs"],
    queryFn: () => executionClient.logs(id!),
    enabled: !!id,
    refetchInterval: 2000,
  });
}

export function useExecutionList(params: { limit?: number; status?: string; tool_slug?: string } = {}) {
  return useQuery({
    queryKey: ["executions", params],
    queryFn: () => executionClient.list(params),
  });
}

export function useCancelExecution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => executionClient.cancel(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["executions", id] });
      qc.invalidateQueries({ queryKey: ["executions"] });
    },
  });
}

export function useRetryExecution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => executionClient.retry(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["executions"] }),
  });
}
