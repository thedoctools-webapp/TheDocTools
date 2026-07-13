// Wave 1 | Typed REST v1 client for the frontend.
//
// - Builds URLs from VITE_SUPABASE_PROJECT_ID (survives publish).
// - Attaches the current Supabase session's JWT as bearer.
// - Propagates X-Correlation-Id / X-Session-Id via withCorrelationHeaders.
// - Maps RFC 7807 problem+json into a typed ApiError.
//
// This is the app's local SDK. When the standalone TS SDK ships (Wave 1
// deliverable 2), it will follow the same surface.

import { supabase } from "@/integrations/supabase/client";
import { withCorrelationHeaders } from "@/lib/correlation";

const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined;

function baseUrl(): string {
  if (!PROJECT_ID) throw new Error("VITE_SUPABASE_PROJECT_ID is not set");
  return `https://${PROJECT_ID}.supabase.co/functions/v1/rest-v1`;
}

export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  correlation_id?: string;
  errors?: Record<string, unknown>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly problem: Problem;
  readonly correlationId?: string;
  constructor(problem: Problem, correlationId?: string) {
    super(problem.detail || problem.title || `HTTP ${problem.status}`);
    this.status = problem.status;
    this.problem = problem;
    this.correlationId = correlationId ?? problem.correlation_id;
  }
}

export interface Envelope<T> {
  data: T;
  meta?: {
    limit?: number;
    next_cursor?: string | null;
    has_more?: boolean;
    fields?: string[];
    [k: string]: unknown;
  };
}

interface RequestOptions {
  method?: "GET" | "POST" | "DELETE";
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  idempotencyKey?: string;
  /** When true, don't throw on non-2xx — return the parsed problem instead. */
  noThrow?: boolean;
}

async function bearer(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function toQueryString(q: RequestOptions["query"]): string {
  if (!q) return "";
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null) continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<Envelope<T>> {
  const token = await bearer();
  const init = withCorrelationHeaders({
    method: opts.method ?? "GET",
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (opts.idempotencyKey) headers.set("X-Idempotency-Key", opts.idempotencyKey);

  const url = `${baseUrl()}${path}${toQueryString(opts.query)}`;
  const res = await fetch(url, { ...init, headers });
  const correlationId = res.headers.get("X-Correlation-Id") ?? undefined;
  const contentType = res.headers.get("Content-Type") ?? "";
  const parsed = contentType.includes("json") ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    const problem: Problem = parsed && typeof parsed === "object"
      ? (parsed as Problem)
      : { type: "about:blank", title: res.statusText || "Error", status: res.status };
    if (opts.noThrow) return { data: problem as unknown as T };
    throw new ApiError(problem, correlationId);
  }
  return (parsed ?? { data: null }) as Envelope<T>;
}

// ------------------------------------------------------------------ //
// Typed endpoint helpers. Add new ones alongside the OpenAPI routes.
// ------------------------------------------------------------------ //

export interface Org {
  id: string;
  slug: string;
  name: string;
  role?: string;
  created_at: string;
  updated_at: string;
}
export const listOrgs = (query?: { limit?: number; cursor?: string }) =>
  apiRequest<Org[]>("/v1/orgs", { query });
export const getOrg = (id: string) => apiRequest<Org>(`/v1/orgs/${id}`);

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  role?: string;
  created_at: string;
}
export const listWorkspaces = (query?: { limit?: number; cursor?: string }) =>
  apiRequest<Workspace[]>("/v1/workspaces", { query });
export const getWorkspace = (id: string) => apiRequest<Workspace>(`/v1/workspaces/${id}`);

export interface Collection {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  curator_id: string | null;
  is_public: boolean;
  published_at: string | null;
  updated_at: string;
  tools?: Array<{ tool_id: string; sort_order: number; note: string | null }>;
}
export const listCollections = (query?: { limit?: number; cursor?: string }) =>
  apiRequest<Collection[]>("/v1/collections", { query });
export const getCollection = (slug: string) => apiRequest<Collection>(`/v1/collections/${slug}`);

export interface AIRun {
  id: string;
  tool_id: string | null;
  prompt_id: string | null;
  model: string | null;
  status: string;
  tokens_in: number | null;
  tokens_out: number | null;
  cost_credits: number | null;
  duration_ms: number | null;
  created_at: string;
  error?: string | null;
  input?: unknown;
  output?: unknown;
}
export const listAIRuns = (query?: { limit?: number; cursor?: string; fields?: string }) =>
  apiRequest<AIRun[]>("/v1/ai/runs", { query });
export const getAIRun = (id: string, fields?: string) =>
  apiRequest<AIRun>(`/v1/ai/runs/${id}`, { query: { fields } });

export interface WebhookRow {
  id: string;
  workspace_id: string;
  url: string;
  description: string | null;
  events: string[];
  is_active: boolean;
  created_at: string;
}
export const listWebhooks = (workspaceId: string, query?: { limit?: number; cursor?: string }) =>
  apiRequest<WebhookRow[]>("/v1/webhooks", { query: { workspace_id: workspaceId, ...query } });

export interface CreateWebhookInput {
  workspace_id: string;
  url: string;
  description?: string;
  events: string[];
  secret: string;
  is_active?: boolean;
}
export const createWebhook = (body: CreateWebhookInput, idempotencyKey?: string) =>
  apiRequest<WebhookRow>("/v1/webhooks", { method: "POST", body, idempotencyKey });

export const deleteWebhook = (id: string) =>
  apiRequest<{ id: string; deleted: boolean }>(`/v1/webhooks/${id}`, { method: "DELETE" });

export const emitEvent = (
  body: { event_name: string; aggregate_type?: string; aggregate_id?: string; payload?: Record<string, unknown> },
  idempotencyKey?: string,
) => apiRequest<{ accepted: boolean; correlation_id: string }>("/v1/events", {
  method: "POST",
  body,
  idempotencyKey,
});
