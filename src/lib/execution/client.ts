// Client SDK for the Execution Engine.
// Thin wrapper over supabase.functions.invoke() that propagates correlation
// IDs and idempotency keys, and returns typed results.
import { supabase } from "@/integrations/supabase/client";
import type { ExecutionCreateRequest, ExecutionRecord } from "./types";

function corrId() {
  return crypto.randomUUID();
}

async function call<T>(path: string, init: {
  method?: string;
  body?: unknown;
  idempotencyKey?: string;
  correlationId?: string;
}): Promise<T> {
  const headers: Record<string, string> = {
    "X-Correlation-Id": init.correlationId ?? corrId(),
  };
  if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;

  const { data, error } = await supabase.functions.invoke(`execution-run${path}`, {
    method: (init.method ?? "GET") as any,
    body: init.body,
    headers,
  });
  if (error) throw error;
  return data as T;
}

export const executionClient = {
  create(input: ExecutionCreateRequest & { idempotencyKey?: string }) {
    const { idempotencyKey, ...rest } = input;
    return call<ExecutionRecord>("/v1/executions", {
      method: "POST",
      body: rest,
      idempotencyKey,
    });
  },
  get(id: string) {
    return call<ExecutionRecord>(`/v1/executions/${id}`, { method: "GET" });
  },
  result(id: string) {
    return call<{ status: string; result_ref: string | null; error: unknown; artifacts: unknown[] }>(
      `/v1/executions/${id}/result`,
      { method: "GET" },
    );
  },
  logs(id: string, limit = 200) {
    return call<{ items: Array<{ id: string; event_type: string; payload: unknown; created_at: string }> }>(
      `/v1/executions/${id}/logs?limit=${limit}`,
      { method: "GET" },
    );
  },
  list(params: { limit?: number; cursor?: string; status?: string; tool_slug?: string } = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v != null && qs.set(k, String(v)));
    return call<{ items: ExecutionRecord[]; next_cursor: string | null }>(
      `/v1/executions?${qs.toString()}`,
      { method: "GET" },
    );
  },
  cancel(id: string) {
    return call<{ id: string; status: string }>(`/v1/executions/${id}/cancel`, { method: "POST", body: {} });
  },
  retry(id: string) {
    return call<{ id: string; status: string }>(`/v1/executions/${id}/retry`, { method: "POST", body: {} });
  },
};
