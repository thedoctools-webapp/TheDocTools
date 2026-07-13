// @doctools/sdk | Typed client for the DocTools REST v1 API.
// Contract mirrors src/lib/api/restV1.ts inside the main app; the two SHOULD
// stay in lockstep as new endpoints ship.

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
    this.name = "ApiError";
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

export interface ClientOptions {
  baseUrl: string;
  apiKey?: string;
  /** Either a static token or a function that returns the current bearer token. */
  bearerToken?: string | (() => string | null | undefined | Promise<string | null | undefined>);
  /** Custom fetch (e.g. undici). Defaults to global fetch. */
  fetch?: typeof fetch;
  /** Retry policy for 429 / 5xx. Default: 3 attempts. */
  maxRetries?: number;
  /** Base delay in ms for exponential backoff. Default: 250ms. */
  retryBaseMs?: number;
  /** User-Agent to send. */
  userAgent?: string;
  /** Optional static correlation id. Otherwise a new one is generated per instance. */
  correlationId?: string;
}

interface RequestOptions {
  method?: "GET" | "POST" | "DELETE";
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
}

function randomHex(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  (globalThis.crypto ?? (require("node:crypto") as any).webcrypto).getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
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

const RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

export class DocToolsClient {
  private readonly opts: Required<Pick<ClientOptions, "baseUrl" | "maxRetries" | "retryBaseMs">> &
    ClientOptions;
  private readonly correlationId: string;
  private readonly _fetch: typeof fetch;

  constructor(opts: ClientOptions) {
    if (!opts.baseUrl) throw new Error("DocToolsClient: baseUrl is required");
    this.opts = {
      maxRetries: 3,
      retryBaseMs: 250,
      ...opts,
      baseUrl: opts.baseUrl.replace(/\/$/, ""),
    };
    this.correlationId = opts.correlationId ?? randomHex();
    this._fetch = opts.fetch ?? globalThis.fetch;
    if (!this._fetch) {
      throw new Error("DocToolsClient: no fetch implementation. Use Node 18+ or pass opts.fetch.");
    }
  }

  private async resolveToken(): Promise<string | undefined> {
    const t = this.opts.bearerToken;
    if (!t) return undefined;
    if (typeof t === "string") return t;
    const v = await t();
    return v ?? undefined;
  }

  async request<T>(path: string, opts: RequestOptions = {}): Promise<Envelope<T>> {
    const url = `${this.opts.baseUrl}${path}${toQueryString(opts.query)}`;
    const headers = new Headers();
    headers.set("Accept", "application/json");
    headers.set("X-Correlation-Id", this.correlationId);
    if (this.opts.userAgent) headers.set("User-Agent", this.opts.userAgent);
    if (opts.body !== undefined) headers.set("Content-Type", "application/json");
    if (opts.idempotencyKey) headers.set("X-Idempotency-Key", opts.idempotencyKey);
    if (this.opts.apiKey) headers.set("X-Api-Key", this.opts.apiKey);
    const token = await this.resolveToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const init: RequestInit = {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
    };

    let attempt = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const res = await this._fetch(url, init);
      const contentType = res.headers.get("Content-Type") ?? "";
      const parsed = contentType.includes("json") ? await res.json().catch(() => null) : null;
      const corr = res.headers.get("X-Correlation-Id") ?? this.correlationId;

      if (res.ok) return (parsed ?? { data: null }) as Envelope<T>;

      if (RETRY_STATUS.has(res.status) && attempt < this.opts.maxRetries) {
        const retryAfter = Number(res.headers.get("Retry-After")) || 0;
        const backoff = retryAfter > 0
          ? retryAfter * 1000
          : Math.min(8000, this.opts.retryBaseMs * 2 ** attempt) + Math.random() * 100;
        await new Promise((r) => setTimeout(r, backoff));
        attempt++;
        continue;
      }

      const problem: Problem = parsed && typeof parsed === "object"
        ? (parsed as Problem)
        : { type: "about:blank", title: res.statusText || "Error", status: res.status };
      throw new ApiError(problem, corr);
    }
  }

  // ----- Endpoint helpers ------------------------------------------ //

  health() {
    return this.request<{ ok: boolean }>("/v1/health");
  }

  openapi() {
    return this.request<unknown>("/v1/openapi.json");
  }

  me() {
    return this.request<{ id: string; email?: string }>("/v1/me");
  }

  listTools(query?: { limit?: number; cursor?: string; fields?: string; category_id?: string; is_ai?: boolean }) {
    return this.request<Tool[]>("/v1/tools", { query });
  }
  getTool(slug: string, fields?: string) {
    return this.request<Tool>(`/v1/tools/${encodeURIComponent(slug)}`, { query: { fields } });
  }

  listOrgs(query?: { limit?: number; cursor?: string }) {
    return this.request<Org[]>("/v1/orgs", { query });
  }
  getOrg(id: string) {
    return this.request<Org>(`/v1/orgs/${encodeURIComponent(id)}`);
  }

  listWorkspaces(query?: { limit?: number; cursor?: string }) {
    return this.request<Workspace[]>("/v1/workspaces", { query });
  }
  getWorkspace(id: string) {
    return this.request<Workspace>(`/v1/workspaces/${encodeURIComponent(id)}`);
  }

  listCollections(query?: { limit?: number; cursor?: string }) {
    return this.request<Collection[]>("/v1/collections", { query });
  }
  getCollection(slug: string) {
    return this.request<Collection>(`/v1/collections/${encodeURIComponent(slug)}`);
  }

  listAIRuns(query?: { limit?: number; cursor?: string; fields?: string }) {
    return this.request<AIRun[]>("/v1/ai/runs", { query });
  }
  getAIRun(id: string, fields?: string) {
    return this.request<AIRun>(`/v1/ai/runs/${encodeURIComponent(id)}`, { query: { fields } });
  }

  listWebhooks(workspaceId: string, query?: { limit?: number; cursor?: string }) {
    return this.request<Webhook[]>("/v1/webhooks", {
      query: { workspace_id: workspaceId, ...query },
    });
  }
  createWebhook(body: CreateWebhookInput, idempotencyKey?: string) {
    return this.request<Webhook>("/v1/webhooks", { method: "POST", body, idempotencyKey });
  }
  deleteWebhook(id: string) {
    return this.request<{ id: string; deleted: boolean }>(`/v1/webhooks/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  emitEvent(
    body: {
      event_name: string;
      aggregate_type?: string;
      aggregate_id?: string;
      payload?: Record<string, unknown>;
    },
    idempotencyKey?: string,
  ) {
    return this.request<{ accepted: boolean; correlation_id: string }>("/v1/events", {
      method: "POST",
      body,
      idempotencyKey,
    });
  }

  /**
   * Async iterator that walks a cursor-paginated endpoint.
   * @example
   *   for await (const tool of client.paginate<Tool>("/v1/tools", { limit: 50 })) { ... }
   */
  async *paginate<T>(
    path: string,
    query: Record<string, string | number | boolean | undefined> = {},
  ): AsyncGenerator<T, void, void> {
    let cursor: string | undefined = query.cursor as string | undefined;
    while (true) {
      const page = await this.request<T[]>(path, { query: { ...query, cursor } });
      for (const item of page.data ?? []) yield item;
      const next = page.meta?.next_cursor ?? null;
      if (!next || !page.meta?.has_more) return;
      cursor = next;
    }
  }
}

// ----- Types ------------------------------------------------------- //

export interface Tool {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category_id: string | null;
  is_ai: boolean;
  is_published: boolean;
  updated_at: string;
}

export interface Org {
  id: string;
  slug: string;
  name: string;
  role?: string;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  role?: string;
  created_at: string;
}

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

export interface Webhook {
  id: string;
  workspace_id: string;
  url: string;
  description: string | null;
  events: string[];
  is_active: boolean;
  created_at: string;
}

export interface CreateWebhookInput {
  workspace_id: string;
  url: string;
  description?: string;
  events: string[];
  secret: string;
  is_active?: boolean;
}
