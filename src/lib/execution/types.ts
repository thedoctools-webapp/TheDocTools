// Shared execution-engine types (client + server).
export type ExecutionPriority = "realtime" | "high" | "normal" | "low" | "batch";
export type ExecutionStatus =
  | "queued"
  | "validating"
  | "running"
  | "succeeded"
  | "failed"
  | "canceled"
  | "timed_out"
  | "dead_lettered";

export interface ExecutionCreateRequest {
  tool_slug: string;
  tool_version?: string;
  params: Record<string, unknown>;
  priority?: ExecutionPriority;
  tenant_id?: string;
  correlation_id?: string;
  idempotency_key?: string;
}

export interface ExecutionRecord {
  id: string;
  tool_slug: string;
  tool_version: string;
  status: ExecutionStatus;
  priority: ExecutionPriority;
  params: Record<string, unknown>;
  result_ref: string | null;
  error: { code: string; message: string } | null;
  progress_pct: number | null;
  correlation_id: string | null;
  idempotency_key: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface ExecutionProblem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code?: string;
  extensions?: Record<string, unknown>;
}
