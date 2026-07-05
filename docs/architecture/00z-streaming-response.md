# 00z. Streaming Response Engine | Architecture Blueprint

Owner: Principal AI Solutions Architecture
Audience: Senior backend, platform, SRE, and AI engineers
Horizon: 2026 → 2030
Stack of record: React 18 + Vite + TypeScript (Lovable) | Supabase (Postgres 15, Edge Functions on Deno, Realtime) | Provider Abstraction Layer (PAL) | Lovable AI Gateway / OpenAI / Gemini / Anthropic / OpenRouter
Related modules: `00r-ai-model-selection.md`, `00v-ai-provider-abstraction.md`, `00w-openai-integration.md`, `00x-gemini-integration.md`, `00y-openrouter-integration.md`, `15-ai.md`, `17-observability.md`

---

## 1. Streaming Response Overview

### 1.1 Purpose
The Streaming Response Engine (SRE) is the real-time delivery subsystem of the AI Platform. It ingests token, chunk, and event streams from heterogeneous AI providers and delivers them to end users, agents, and downstream services through a single normalized channel with sub-second first-byte latency.

### 1.2 Business value
- **Perceived speed** | Time-to-first-token (TTFT) below 800 ms creates a "thinking with the user" experience, the single strongest driver of AI product retention.
- **Cost visibility** | Streaming lets us meter tokens, media units, and cost in-flight, enabling per-request budgets and abort-on-overrun protection.
- **Governance** | Live streams can be inspected, moderated, and cancelled before completion, protecting against policy violations, credit blowouts, and prompt-injection loops.
- **Product velocity** | Chat, Writer, Code, Agents, RAG, MCP, Voice, and Vision all share one delivery contract, so new AI surfaces ship without re-solving transport.

### 1.3 Technical value
- **Provider independence** | The SRE hides SSE / gRPC / WebSocket / chunked-HTTP differences behind one canonical stream contract (`StreamEvent`).
- **Backpressure & resiliency** | Buffered, cancellable pipelines with heartbeats and resume tokens survive flaky mobile networks and provider hiccups.
- **Composability** | The pipeline is a series of pure transforms (adapter → normalizer → processor → aggregator → dispatcher), each independently testable and swappable.
- **Observability by construction** | Every chunk is tagged with `session_id`, `sequence`, `provider`, `model`, and `latency_ms`, feeding metrics, logs, and analytics without extra instrumentation.

### 1.4 Real-time user experience
- Token-level streaming for chat, writing, code, and reasoning.
- Progressive JSON for structured outputs (tool arguments, form fills).
- Progressive frames for image generation, transcripts for audio, keyframes for video.
- Cancel and regenerate within the same session.
- Reconnect and resume without losing already-delivered content.

### 1.5 Enterprise streaming strategy
- **One contract, many transports** | Canonical `StreamEvent` types over SSE by default, WebSocket for bidirectional / voice, HTTP chunked as fallback, long-poll for locked-down networks.
- **Server-owned session state** | The client is a thin renderer; the server owns lifecycle, retries, and persistence.
- **Zero provider leakage above the PAL** | Business modules never import provider SDKs, never parse provider chunk formats.
- **Cost, safety, and audit are first-class** | Every stream is metered, logged, and auditable end-to-end.

---

## 2. Overall Architecture

```
                                +------------------------+
Frontend (React) ─────────────► |  Streaming Edge API    |
   SSE / WS / HTTP-stream       |  (Supabase Edge Fn)    |
                                +-----------+------------+
                                            │
                        Auth (Supabase Auth) + RBAC (has_permission)
                                            │
                                            ▼
                                +------------------------+
                                | Streaming Session Mgr  |
                                | (state, resume tokens) |
                                +-----------+------------+
                                            │
                                            ▼
                                +------------------------+
                                | Prompt Execution Engine|  ← Policies, budgets, moderation
                                +-----------+------------+
                                            │
                                            ▼
                                +------------------------+
                                | Provider Abstraction   |  ← Provider Registry, Router
                                | Layer (PAL)            |
                                +-----------+------------+
                                            │
                       ┌────────────────────┼────────────────────┐
                       ▼                    ▼                    ▼
                 OpenAI Adapter       Gemini Adapter      OpenRouter Adapter   ...
                       │                    │                    │
                       └────────► Provider Stream Adapter ◄──────┘
                                            │
                                            ▼
                                +------------------------+
                                | Streaming Pipeline     |
                                |  normalize → process → |
                                |  aggregate → dispatch  |
                                +-----------+------------+
                                            │
             ┌────────────────┬─────────────┼─────────────────┬─────────────────┐
             ▼                ▼             ▼                 ▼                 ▼
        Client Bus       Postgres       Analytics         Billing          Observability
       (SSE/WS out)    (sessions,      (events,         (usage,           (metrics,
                        events,        rollups)          costs)            logs, traces)
                        chunks)
```

Integration points:

| Surface | Role in SRE |
| --- | --- |
| **Frontend** | Consumes canonical `StreamEvent` types via SSE/WS; renders deltas, tool calls, and completion. |
| **REST APIs** | `POST /ai/stream`, `POST /ai/stream/:id/cancel`, `GET /ai/stream/:id/resume`, `GET /ai/stream/:id/status`. |
| **Authentication** | Supabase Auth JWT verified on every connect and every resume. |
| **RBAC** | `has_permission(uid, 'ai.stream.execute')` and per-tool scopes gate access; workspace scope enforced via RLS. |
| **Prompt Execution Engine** | Owns policy, budget, moderation, RAG assembly, tool binding; hands a resolved `AiRequest` to the PAL. |
| **Provider Abstraction Layer** | Selects adapter, applies routing hints, negotiates streaming capability, returns a canonical async iterator. |
| **Provider Registry** | Declares which models support streaming, tool streaming, structured streaming, multimodal streaming. |
| **Database (Postgres)** | Persists `stream_sessions`, `stream_events`, `stream_chunks_meta`, `ai_usage_records`, `ai_request_logs`. |
| **Caching (Redis, future)** | Session state, resume buffers, rate-limit counters, connection registry for multi-instance fanout. |
| **Queue System (future)** | Long-running agent streams, batch generations, retries, and background finalization. |
| **Analytics** | Consumes `stream_events` and rollups to feed dashboards (TTFT, TPS, cancel rate, cost per stream). |
| **Billing** | Reads `ai_usage_records` for per-tenant metering; enforces budgets pre-dispatch. |
| **Monitoring / Logging** | Metrics + structured logs + OTEL traces per session; see §16, §17. |

---

## 3. Streaming Lifecycle

Every stream traverses the same 15 stages. Each stage emits a state transition and a telemetry event.

1. **Request Received** | Client opens SSE/WS to `/ai/stream` with `AiRequest` payload and `Idempotency-Key`.
2. **Authentication** | JWT verified; user, workspace, and roles resolved. Anonymous streams rejected.
3. **Validation** | Schema validation (Zod), size limits, moderation pre-check, permission check, feature flag check.
4. **Execution** | Prompt Execution Engine assembles final request: system prompt, context, tools, safety policies, budget envelope.
5. **Provider Connection** | PAL selects adapter and model, opens upstream stream with abort signal, applies retries with jitter.
6. **Stream Initialization** | `stream_sessions` row created with `state = initializing`; resume token minted; client receives `session.started` event.
7. **Token Streaming** | Provider chunks arrive; adapter maps to canonical `StreamEvent` deltas.
8. **Chunk Processing** | Normalizer validates, dedupes, sequences, and enriches with metadata (tokens, latency, cost estimate).
9. **Client Updates** | Dispatcher writes to SSE/WS with sequence numbers and periodic `heartbeat` events.
10. **Completion** | Provider emits terminal event; aggregator finalizes assembled response; `session.completed` sent.
11. **Usage Tracking** | Final token counts, media units, and duration written to `ai_usage_records`.
12. **Cost Tracking** | Cost computed from model catalog; ledger debited; per-tenant budget checked for future requests.
13. **Analytics** | TTFT, tokens/sec, chunk count, cancel/error flags emitted to `stream_events` and metrics pipeline.
14. **Logging** | Structured log line per session (start, complete, error) with `trace_id` and PII scrubbed.
15. **Cleanup** | Resume buffer released or persisted (per policy), abort controllers disposed, connection registry updated.

---

## 4. Streaming Pipeline

The pipeline is a chain of single-responsibility components. Each accepts the previous stage's output and yields a canonical async iterable.

| Component | Responsibility |
| --- | --- |
| **Connection Manager** | Owns transport (SSE/WS/chunked), heartbeats, keep-alive, disconnect detection, backpressure signals. |
| **Provider Stream Adapter** | Provider-specific: opens upstream request, decodes SSE/gRPC/WebSocket, yields raw provider deltas. Lives inside PAL. |
| **Chunk Processor (Normalizer)** | Maps raw deltas to canonical `StreamEvent` types; strips provider-specific fields; validates shape. |
| **Buffer Manager** | Bounded ring buffer per session; supports replay for resume; enforces max-in-flight and drops with backpressure metric. |
| **Event Dispatcher** | Fan-out to (a) client transport, (b) persistence writer, (c) analytics emitter, (d) tool executor when a tool-call is complete. |
| **Response Aggregator** | Reconstructs final assistant message, tool calls with arguments, structured JSON, media descriptors; enforces JSON validity at completion. |
| **Output Formatter** | Applies content policies (redaction, watermarking, citation formatting) before client emission. |
| **Metadata Collector** | Records TTFT, per-chunk latency, token counts, provider IDs, cache hits, safety verdicts. |
| **Completion Handler** | Emits terminal event, finalizes DB rows, releases resources, triggers post-completion hooks (webhooks, workflow steps). |

Canonical event taxonomy (`StreamEvent.type`):

`session.started` · `delta.text` · `delta.reasoning` · `delta.tool_call` · `delta.tool_result` · `delta.json` · `delta.image` · `delta.audio` · `delta.video` · `citation` · `usage` · `heartbeat` · `warning` · `error` · `session.cancelled` · `session.completed`

---

## 5. Supported Streaming Types

| Type | Canonical events | Notes |
| --- | --- | --- |
| **Text streaming** | `delta.text` | Default chat / writer surface. |
| **Chat streaming** | `delta.text`, `citation`, `usage` | Multi-turn context managed by Prompt Execution Engine. |
| **Structured JSON streaming** | `delta.json` (JSON patches or path/value fragments) | Validated at `session.completed` against declared schema; partial paths exposed for progressive UIs. |
| **Function calling** | `delta.tool_call` (name, argument fragments) → aggregated tool invocation | Arguments streamed as string fragments; assembled before dispatch to tool executor. |
| **Tool calling (agents)** | `delta.tool_call` + `delta.tool_result` interleaved across iterations | Bounded by `stopWhen`/step count in the Execution Engine. |
| **Vision results** | `delta.text` + `citation` (bounding boxes, regions) | Descriptions or extracted structure streamed as text/JSON. |
| **Code generation** | `delta.text` with `language` metadata | Client renders progressive syntax highlighting. |
| **Reasoning output** | `delta.reasoning` (separate channel) | Rendered in a distinct UI region; may be redacted by policy. |
| **Multimodal (future)** | `delta.image` / `delta.audio` / `delta.video` (base64 or object URLs to Storage) | Frames or segments streamed as they arrive; large media uploaded to Storage and referenced by URL. |

---

## 6. Provider Normalization

The SRE consumes only what the PAL emits: a canonical async iterator of `StreamEvent`. Provider quirks are absorbed inside each adapter.

| Provider | Native transport | Normalization notes |
| --- | --- | --- |
| **OpenAI (Responses / Chat Completions)** | SSE with `data:` JSON, `[DONE]` sentinel | Map `choices[0].delta.content` → `delta.text`; `delta.tool_calls[].function.arguments` → `delta.tool_call`; `response.completed` → `session.completed`; usage from final `response.usage`. |
| **Google Gemini** | SSE / gRPC with `GenerateContentResponse` chunks | Map `candidates[0].content.parts[]` to text / tool / inline data deltas; `usageMetadata` → `usage`; safety ratings → `warning`. |
| **Anthropic Claude** | SSE with event-typed frames (`message_start`, `content_block_delta`, `message_delta`, `message_stop`) | Map `content_block_delta.text_delta` → `delta.text`; `input_json_delta` → `delta.tool_call`; `thinking_delta` → `delta.reasoning`; `message_delta.usage` → `usage`. |
| **OpenRouter** | OpenAI-compatible SSE + `usage.cost` metadata | Reuse OpenAI mapping; take authoritative cost from OpenRouter payload. |
| **Future providers** | Any (SSE, gRPC, WebSocket) | Adapter must implement `IProviderStream` returning `AsyncIterable<StreamEvent>`; capabilities declared in Provider Registry. |

Unified streaming interface (contract, not code):

- `IProviderStream.open(request, signal) → AsyncIterable<StreamEvent>`
- `IProviderStream.capabilities → { text, tool_calls, structured_json, reasoning, vision, image_out, audio_out, video_out, resumable }`
- Adapters MUST honor `AbortSignal`, MUST emit exactly one terminal event, MUST attach `sequence` monotonically.

---

## 7. Streaming State Machine

States and canonical transitions:

```
                    ┌──────────┐
                    │ Pending  │
                    └────┬─────┘
                         │ authorize + validate
                         ▼
                  ┌──────────────┐
                  │ Initializing │
                  └──────┬───────┘
                         │ upstream opened
                         ▼
                  ┌──────────────┐    heartbeat/backpressure    ┌────────┐
                  │  Connected   │◄──────────────────────────── │ Paused │
                  └──────┬───────┘                              └───▲────┘
                         │ first delta                              │
                         ▼                                          │
                  ┌──────────────┐  client pause / policy pause ────┘
                  │  Streaming   │
                  └──┬──┬──┬──┬──┘
                     │  │  │  └───► timeout ──► ┌───────────┐
                     │  │  └────► client cancel ► │ Cancelled │
                     │  └───────► provider error ►┌───────────┐
                     │                            │  Failed    │──► Retrying (bounded)
                     │                            └─────┬─────┘
                     │ terminal event                    │
                     ▼                                    │ success on retry
                  ┌──────────────┐                       ▼
                  │  Completed   │◄──────────────── (re-enters Streaming)
                  └──────────────┘
```

Transition rules:
- All transitions are recorded as `stream_events` with `from_state`, `to_state`, and reason.
- `Cancelled`, `TimedOut`, `Failed`, `Completed` are terminal — no further deltas dispatched.
- `Retrying` is entered only for transient upstream errors (5xx, network, 429) with exponential backoff and jitter; capped at N attempts and total time budget.
- `Paused` freezes client dispatch but continues upstream buffering until `max_buffer_bytes`; beyond that, the session degrades to `Failed` with reason `backpressure_exceeded`.
- `Resuming` is a sub-state of `Initializing` triggered by a valid resume token; replays buffered events from `last_ack_sequence + 1`.

---

## 8. Client Communication

| Transport | When | Notes |
| --- | --- | --- |
| **SSE (default)** | All read-only streams (chat, writer, code, structured JSON). | Simple, HTTP/2 friendly, works with CDNs and Supabase Edge Functions. `event:` + `id:` + `data:` per canonical `StreamEvent`. `id` = sequence for resume. |
| **WebSockets** | Bidirectional surfaces: voice, live collaboration, agent interruption, MCP tool streams. | Framed JSON messages; ping/pong at 15s. |
| **HTTP chunked streaming** | Server-to-server, non-browser SDKs. | Same canonical events, newline-delimited JSON (NDJSON). |
| **Long polling (fallback)** | Restrictive corporate networks. | Client requests `?since=<sequence>`; server flushes buffered events or holds up to 25s. |

Connection features:

- **Keep-alive** | HTTP/2 with 60s idle; SSE emits `heartbeat` every 15s.
- **Reconnect strategy** | Exponential backoff (0.5s, 1s, 2s, 4s, 8s, cap 30s) with jitter; client sends `Last-Event-ID` on reconnect.
- **Heartbeat** | Server heartbeat every 15s; client considers connection dead after 3 missed heartbeats and reconnects.
- **Session recovery** | Resume token (short-lived JWT bound to `session_id`, `user_id`, `last_ack_sequence`) allows continuation within `resume_ttl` (default 5 minutes; configurable per surface).
- **Ordering guarantee** | Monotonic `sequence` per session; client discards out-of-order or duplicate events by sequence.

---

## 9. Stream Control

| Control | Mechanism |
| --- | --- |
| **Pause** | Client sends `PATCH /ai/stream/:id { state: 'paused' }` or WS `control` frame; server stops dispatching, continues buffering until cap. |
| **Resume** | `PATCH /ai/stream/:id { state: 'streaming' }`; server flushes buffered events. |
| **Cancel** | `POST /ai/stream/:id/cancel`; server aborts upstream via `AbortController`, writes `session.cancelled`, finalizes usage for tokens already produced. |
| **Retry** | Automatic for transient upstream failures inside `Retrying` state; manual via client `POST /ai/stream/:id/retry` from a terminal `Failed` state within retry TTL. |
| **Restart** | Client issues a new `POST /ai/stream` with `parent_session_id` for lineage; treated as a fresh billing event. |
| **Timeout** | Per-surface hard cap (default 120s wall clock, 60s idle without deltas); enforced by server timer, not client. |
| **Rate limiting** | Token-bucket per (user, workspace, model) via `check_rate_limit`; per-IP for anon endpoints; per-tenant concurrent-stream cap. |
| **Priority queues** | Streams tagged with `priority ∈ {interactive, background, batch}`; interactive bypass queues; background/batch throttled under load. |
| **Concurrent streams** | Per-user default cap (e.g., 5 interactive, 2 background); enforced at Session Manager; excess returns `429 concurrent_limit`. |

---

## 10. Response Processing

- **Chunk validation** | Every provider delta validated against adapter schema before entering the pipeline; malformed chunks logged, dropped, and counted toward provider health.
- **Response assembly** | Aggregator maintains an append-only buffer of text, reasoning, tool-call arguments, and structured JSON paths keyed by `content_index`.
- **Streaming metadata** | Each dispatched event carries `sequence`, `elapsed_ms`, `provider_id`, `model_id`, `finish_reason` (when known).
- **Token counting** | Prefer provider-reported usage; fall back to a local tokenizer approximation for interim metering (marked `estimated=true`).
- **Completion detection** | Trigger on provider terminal event OR abort OR timeout OR safety block; aggregator emits `session.completed` exactly once.
- **JSON validation** | For structured streams, aggregator validates final JSON against the declared schema at completion; on failure, emit `error` with `code=schema_validation_failed` and preserve partial output for debugging.
- **Partial responses** | Preserved in `stream_sessions.partial_output` for cancelled / failed sessions so UIs can display "stopped here".
- **Final response generation** | Full assistant message assembled and persisted to `ai_runs`/`messages` (per surface) atomically with usage + cost.

---

## 11. REST API Architecture

All endpoints are versioned (`/v1/…`), authenticated via Supabase JWT, rate-limited, and idempotent where mutating.

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/v1/ai/stream` | POST (SSE upgrade) | Start a new stream. Body: `AiRequest` (system, messages, tools, response_format, safety, budget). Returns SSE. |
| `/v1/ai/stream/ws` | GET (WS upgrade) | WebSocket variant for bidirectional surfaces. |
| `/v1/ai/stream/:id/cancel` | POST | Cancel a running stream. |
| `/v1/ai/stream/:id/pause` | PATCH | Pause dispatch. |
| `/v1/ai/stream/:id/resume` | GET (SSE) | Resume with `Last-Event-ID` header. |
| `/v1/ai/stream/:id/status` | GET | Current state, sequence, tokens, cost. |
| `/v1/ai/stream/history` | GET | Paginated session history for the caller / workspace. |
| `/v1/ai/stream/usage` | GET | Rollups (day/week/month) by user / workspace / model. |
| `/v1/ai/stream/health` | GET | Provider health, queue depth, active connections. Admin only. |

Headers:
- `Authorization: Bearer <jwt>`
- `Idempotency-Key: <uuid>` (required for POST)
- `X-Stream-Transport: sse|ws|ndjson` (optional hint)
- `Last-Event-ID: <sequence>` (resume)

Errors follow a canonical envelope: `{ error: { code, message, retryable, provider_hint, trace_id } }`.

---

## 12. Database Design

All tables live in `public`, ship with explicit `GRANT`, `ENABLE RLS`, and policies scoped to `auth.uid()` and workspace membership. High-volume tables are partitioned by month.

| Table | Purpose | Key columns |
| --- | --- | --- |
| `stream_sessions` | One row per stream. | `id uuid pk`, `user_id`, `workspace_id`, `surface`, `provider`, `model`, `state`, `started_at`, `first_byte_at`, `completed_at`, `duration_ms`, `finish_reason`, `parent_session_id`, `resume_token_hash`, `partial_output jsonb`, `error jsonb`, `cost_cents`, `tokens_in`, `tokens_out`. |
| `stream_events` (partitioned monthly) | State transitions and lifecycle events. | `id bigint pk`, `session_id`, `sequence`, `type`, `from_state`, `to_state`, `payload jsonb`, `created_at`. |
| `stream_chunks_meta` (partitioned monthly, optional retention) | Per-chunk metadata for post-hoc analysis; content NOT stored by default (privacy + cost). | `id bigint pk`, `session_id`, `sequence`, `kind`, `bytes`, `tokens`, `latency_ms`, `created_at`. |
| `ai_usage_records` | Finalized usage per session (billing source of truth). | `id`, `session_id`, `user_id`, `workspace_id`, `provider`, `model`, `tokens_in`, `tokens_out`, `reasoning_tokens`, `cached_tokens`, `media_units jsonb`, `duration_ms`, `bandwidth_bytes`, `cost_cents`, `currency`, `created_at`. |
| `stream_response_metadata` | Final assembled response descriptor (message id, storage refs). | `session_id pk`, `message_id`, `tool_calls jsonb`, `citations jsonb`, `storage_refs jsonb`. |
| `stream_errors` | Structured error records for triage. | `id`, `session_id`, `code`, `provider_code`, `retryable`, `attempt`, `message`, `stack`, `created_at`. |
| `stream_metrics_daily` (rollup) | Pre-aggregated KPIs per day/model/workspace. | `day`, `workspace_id`, `model`, `sessions`, `completed`, `cancelled`, `failed`, `ttft_p50_ms`, `ttft_p95_ms`, `tps_p50`, `tokens_in`, `tokens_out`, `cost_cents`. |
| `stream_audit_logs` | Sensitive lifecycle audit (cancel by admin, policy blocks). | `id`, `actor_id`, `session_id`, `action`, `reason`, `diff jsonb`, `created_at`. |

Indexes: `stream_sessions(user_id, started_at desc)`, `stream_sessions(state) WHERE state IN ('initializing','streaming','paused','retrying')`, `stream_events(session_id, sequence)`, `ai_usage_records(workspace_id, created_at desc)`.

Retention: `stream_chunks_meta` 7 days, `stream_events` 30 days, `stream_sessions` + `ai_usage_records` 365 days, rollups indefinite. Configurable per tenant plan.

---

## 13. Folder Structure

```
ai/
└── streaming/
    ├── engine/
    │   ├── pipeline.ts               # Wires normalize → process → aggregate → dispatch
    │   ├── stateMachine.ts           # Canonical state transitions + guards
    │   └── policies/                 # Timeouts, retries, backpressure, priority
    ├── sessions/
    │   ├── sessionManager.ts         # Create/lookup/cancel/pause sessions
    │   ├── resumeTokens.ts           # Mint / verify short-lived resume JWTs
    │   └── concurrencyGuard.ts       # Per-user/workspace concurrent-stream caps
    ├── connections/
    │   ├── sse.ts                    # SSE transport (default)
    │   ├── websocket.ts              # WS transport
    │   ├── chunkedHttp.ts            # NDJSON transport
    │   ├── longPoll.ts               # Fallback transport
    │   ├── heartbeat.ts              # Keep-alive + dead-connection detection
    │   └── registry.ts               # In-instance connection map (Redis-backed in multi-instance)
    ├── adapters/                     # Thin re-exports from PAL adapters (never provider SDKs here)
    │   ├── index.ts
    │   └── types.ts                  # IProviderStream + StreamEvent contracts
    ├── processors/
    │   ├── normalizer.ts             # Provider delta → StreamEvent
    │   ├── validator.ts              # Zod schemas for canonical events
    │   ├── enricher.ts               # sequence, elapsed_ms, tokens, cost estimate
    │   └── moderator.ts              # Live content policy checks
    ├── buffers/
    │   ├── ringBuffer.ts             # Bounded per-session buffer for resume
    │   └── backpressure.ts           # Watermarks + drop policy
    ├── events/
    │   ├── dispatcher.ts             # Fan-out to client/db/analytics/tools
    │   ├── persistence.ts            # stream_events + stream_chunks_meta writer
    │   └── analytics.ts              # Metrics + rollup emitters
    ├── responses/
    │   ├── aggregator.ts             # Rebuild final message + tool calls + JSON
    │   ├── formatter.ts              # Redaction, citations, watermarking
    │   └── finalizer.ts              # Persist ai_runs + ai_usage_records atomically
    ├── controllers/
    │   ├── startStream.ts            # POST /ai/stream handler
    │   ├── cancelStream.ts
    │   ├── pauseResumeStream.ts
    │   ├── statusStream.ts
    │   └── historyUsage.ts
    ├── middleware/
    │   ├── auth.ts                   # JWT verification
    │   ├── rbac.ts                   # has_permission checks
    │   ├── rateLimit.ts              # Token-bucket via check_rate_limit
    │   ├── idempotency.ts            # Idempotency-Key handling
    │   └── tracing.ts                # OTEL span injection
    ├── validators/
    │   ├── requestSchemas.ts         # AiRequest zod schemas
    │   └── eventSchemas.ts           # StreamEvent zod schemas
    ├── services/
    │   ├── usageService.ts
    │   ├── costService.ts
    │   ├── auditService.ts
    │   └── providerHealthService.ts
    ├── config/
    │   ├── timeouts.ts
    │   ├── limits.ts
    │   └── transports.ts
    ├── tests/
    │   ├── unit/
    │   ├── integration/
    │   ├── streaming/                # Recorded provider fixtures
    │   ├── load/                     # k6 / autocannon scenarios
    │   └── security/
    └── shared/
        ├── types.ts                  # StreamEvent, AiRequest, AiResponse
        ├── errors.ts                 # Canonical error taxonomy
        ├── logger.ts                 # PII-scrubbed structured logger
        └── metrics.ts                # Metric names + histogram buckets
```

Directory purposes:
- **engine/** | The composed pipeline and state machine. Zero transport concerns.
- **sessions/** | Lifecycle owner: creation, cancellation, resume, concurrency.
- **connections/** | Transport implementations, one per protocol, sharing the same emit contract.
- **adapters/** | Contract types plus re-exports from the PAL; provider-specific code lives in PAL, not here.
- **processors/** | Pure transforms over the event stream.
- **buffers/** | Memory-safe holding of in-flight events for resume + backpressure.
- **events/** | Fan-out and persistence of dispatched events.
- **responses/** | Final assembly, formatting, and durable finalization.
- **controllers/** | HTTP/WS entry points, thin.
- **middleware/** | Cross-cutting concerns applied per request.
- **validators/** | Schemas for inputs and canonical events.
- **services/** | Domain services used by controllers and finalizer.
- **config/** | Static configuration with per-env overrides.
- **tests/** | All test tiers with recorded provider fixtures.
- **shared/** | Types, errors, logger, metrics used across the module.

---

## 14. Security

- **Authentication** | Supabase JWT required on connect and on every resume. Anonymous streams disallowed for AI surfaces.
- **RBAC** | `has_permission(auth.uid(), 'ai.stream.execute')`, per-tool scopes (`ai.tool.<slug>.invoke`), admin-only endpoints gated by `has_role(uid,'admin')`.
- **Connection validation** | Origin allowlist, `Sec-WebSocket-Protocol` validation, CSRF-safe by JWT bearer.
- **Input validation** | Zod schemas at the edge; hard caps on prompt length, message count, tool count, attachment size.
- **Encryption** | TLS 1.3 in transit, AES-256 at rest (Supabase Storage + Postgres). Resume tokens are HMAC-signed JWTs with short TTL.
- **Secure streaming** | No cookies for stream endpoints (bearer only); `Cache-Control: no-store` on all streams; strict CORS with per-tenant origin lists.
- **Session protection** | Resume tokens bound to `(session_id, user_id, ip_class)`; single-use per resume; rotated on issue.
- **Audit logging** | `stream_audit_logs` for admin cancels, policy blocks, budget stops, safety trips.
- **OWASP** | Injection guards (message content treated as data), rate limiting, size limits, dependency scanning, secure headers (`Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`), no server-side echo of provider errors that could leak keys.

---

## 15. Performance

- **Connection pooling** | HTTP/2 keep-alive to providers via `undici` agents; per-provider pool with warm connections.
- **Buffer optimization** | Ring buffers sized to `max_pending_bytes` (default 512 KB) with high/low watermarks (75%/25%).
- **Chunk compression** | `Content-Encoding: gzip` for SSE where clients advertise it; permessage-deflate for WS.
- **Streaming optimization** | Zero-copy passthrough where possible; single JSON parse per chunk; avoid regex on hot path.
- **Parallel processing** | Persistence, analytics, and dispatch run in parallel via `Promise.all`; dispatch never blocks on DB writes.
- **Caching** | Provider Registry cached in-process with 60s TTL; model catalog cached; prompt template compilation cached.
- **Memory optimization** | Backpressure aborts upstream when client is slow; explicit disposal of `AbortController`, buffers, and iterators on completion.
- **Resource cleanup** | Finalizer runs in a `try/finally` around the pipeline; a `stuck_session_reaper` sweeps sessions stuck > timeout.

Targets: TTFT p95 < 800 ms, dispatch overhead p95 < 5 ms per chunk, memory per active stream < 1 MB.

---

## 16. Monitoring

Metric names use `stream.<domain>.<name>`; dimensions include `provider`, `model`, `surface`, `workspace_tier`.

| Metric | Type | Alert condition |
| --- | --- | --- |
| `stream.sessions.active` | gauge | Region-level saturation vs. capacity plan. |
| `stream.ttft_ms` | histogram | p95 > 1500 ms for 10 min. |
| `stream.duration_ms` | histogram | p95 > SLO for surface. |
| `stream.connection.health` | gauge | Missed heartbeat ratio > 2%. |
| `stream.connection.dropped_total` | counter | Sudden 3× baseline. |
| `stream.errors_total` | counter | Rate > 2% of sessions in 5 min. |
| `stream.completion_rate` | ratio | < 95% for 15 min. |
| `stream.provider.latency_ms` | histogram | Per-provider degradation vs. rolling baseline. |
| `stream.backpressure_drops_total` | counter | Any sustained non-zero value. |
| `stream.retries_total` | counter | Per-provider spikes. |

Dashboards: Real-time overview, Provider health, Cost per stream, Cancel/retry funnel, Tenant top-N.

---

## 17. Logging & Auditing

Structured JSON logs, all PII scrubbed by the shared logger (`src/lib/logger.ts` equivalent on the server).

| Log stream | Contents |
| --- | --- |
| **Streaming logs** | `session.started`, `session.completed`, `session.cancelled`, `session.failed` with durations, tokens, cost. |
| **Connection logs** | Transport, negotiated protocol, disconnect reasons, reconnect counts. |
| **Response logs** | Final message length, tool-call count, structured-schema validation result. |
| **Error logs** | Canonical error code, provider code, attempt, retryable flag, trace ID. |
| **Security logs** | Auth failures, RBAC denials, safety blocks, rate-limit hits. |
| **Audit logs** | `stream_audit_logs` writes for admin actions, budget stops, policy overrides. |
| **Performance logs** | Slow chunks (>250 ms), buffer high-watermark events, backpressure drops. |
| **Usage logs** | Final `ai_usage_records` snapshots mirrored for external SIEM. |

Every log carries `trace_id`, `session_id`, `user_id?`, `workspace_id?`, `provider`, `model`. Retention aligns with `17-observability.md`.

---

## 18. Cost & Usage Tracking

- **Input tokens** | From provider usage where available; else local tokenizer estimate flagged `estimated=true`.
- **Output tokens** | Same source hierarchy.
- **Reasoning / cached tokens** | Captured when the provider exposes them (OpenAI reasoning, Gemini cached).
- **Streaming duration** | `completed_at − started_at`, plus `time_to_first_byte`.
- **Provider costs** | Computed from `ai_models.price` (per 1K tokens or per media unit); OpenRouter uses provider-supplied `usage.cost`.
- **Bandwidth usage** | Bytes sent to client per session, recorded on `stream_sessions.bandwidth_bytes`.
- **Rollups** | Daily, weekly, monthly aggregates in `stream_metrics_daily`, `ai_usage_daily`, `ai_usage_monthly`.
- **Per-scope views** | User, team (workspace), tenant, org; queryable via `/ai/stream/usage`.
- **Budget monitoring** | Pre-dispatch check against workspace + user budgets; soft warnings at 80%, hard stop at 100%; over-budget request returns `402 budget_exceeded`.

---

## 19. Testing Strategy

| Tier | Coverage |
| --- | --- |
| **Unit tests** | Normalizer per provider, state-machine transitions, buffer eviction, aggregator JSON assembly, cost calculator. |
| **Integration tests** | Full pipeline with mocked provider adapters; SSE and WS transports; resume after simulated disconnect. |
| **Streaming tests** | Recorded provider fixtures (VCR-style) covering happy path, mid-stream error, safety trip, tool-call sequences, structured JSON, reasoning. |
| **Load tests** | k6 scenarios ramping to target concurrent streams; measure TTFT, dispatch latency, memory. |
| **Stress tests** | Kill upstream mid-stream, kill client mid-stream, exhaust buffer, saturate concurrency cap. |
| **Performance tests** | Micro-benchmarks for hot paths (normalize, dispatch, aggregate). Regression gate in CI. |
| **Security tests** | AuthZ negative tests, resume-token tampering, injection payloads, oversize prompts, CORS abuse. |
| **Regression tests** | Golden traces per provider replayed on every release; diff canonical events. |

CI matrix runs all tiers; nightly runs load + stress in a dedicated environment.

---

## 20. Scalability

- **Millions of concurrent streams** | Stateless edge instances (Supabase Edge Functions / Kubernetes pods) behind an anycast LB; sticky routing by `session_id` via consistent hashing (Redis-backed registry) enables resume on any node.
- **Enterprise customers** | Per-tenant concurrent caps, isolated priority queues, dedicated provider pools optional.
- **Global regions** | Multi-region deployment; nearest-region routing; provider adapters aware of regional endpoints (US, EU, APAC). Data residency enforced via workspace region tag.
- **AI Agents** | Long-running agent loops modeled as parent + child sessions; backpressure and step caps prevent runaway loops.
- **Workflow Automation** | Streams can be started, awaited, and consumed by workflow nodes; child streams inherit budget + trace context.
- **Marketplace** | Third-party tools invoked via the same pipeline through PAL; marketplace tools cannot access provider SDKs directly.
- **Multi-tenancy** | RLS on every table; per-tenant rate limits and budgets; per-tenant model catalog visibility.
- **Microservices migration** | Streaming engine is packaged as a bounded context; extraction path: sessions + engine → gRPC service, transports remain at the edge, persistence + analytics unchanged.

---

## 21. Common Anti-Patterns

| Anti-pattern | Failure mode | Avoid by |
| --- | --- | --- |
| **Buffer overflows** | Unbounded per-session buffers exhaust memory. | Bounded ring buffers with watermarks + backpressure to upstream abort. |
| **Memory leaks** | Dangling AbortControllers, iterators, subscribers. | Pipeline wrapped in `try/finally`; explicit `dispose()`; leak tests in CI. |
| **Blocking streams** | Sync DB write on hot path pauses dispatch. | Dispatch first, persist asynchronously; never `await` non-critical work in hot path. |
| **No reconnect strategy** | Mobile flaps → lost tokens → user restarts prompt. | Sequence IDs + `Last-Event-ID` + resume tokens + client backoff. |
| **Poor error handling** | Provider stack traces leak; users see cryptic errors. | Canonical error taxonomy; scrub provider text; user-safe messages + `trace_id`. |
| **Provider-specific logic above PAL** | Business modules break on provider swap. | All provider knowledge stays in adapters + registry; enforce via lint rule banning provider SDK imports outside `providers/*`. |
| **Weak security** | Long-lived stream tokens, missing origin check. | Short-lived resume JWTs, strict CORS, RBAC on every action. |
| **No monitoring** | Silent regressions in TTFT or completion rate. | Golden SLOs, dashboards, alerting on burn rate. |
| **Single-writer completion** | Race between server `onFinish` and client abort loses partial output. | Split responsibility: completed → server persists; aborted → client persists (same pattern used in AI SDK abort/cancel). |

---

## 22. Enterprise Best Practices

- **Architecture** | One canonical event contract; provider quirks isolated in adapters; pipeline stages independently deployable.
- **Security** | Least privilege by default (RBAC + RLS), short-lived tokens, encrypted in transit and at rest, no provider secrets client-side.
- **Performance** | Optimize for TTFT and steady-state throughput separately; measure both; regression-gate them.
- **Scalability** | Design for horizontal fanout from day one; keep session state externalizable (Redis-ready) even if we start in-process.
- **Maintainability** | Contracts before code; schema-validate every boundary; keep hot paths pure and free of I/O beyond dispatch and persistence.
- **Developer experience** | One-line SDK to start a stream; typed `StreamEvent` union; local mocks with recorded fixtures; comprehensive OpenAPI.
- **Operational excellence** | Runbooks for each failure mode; automated stuck-session reaper; auto-refund on server-side failures; per-tenant status page hooks.

---

## 23. Implementation Roadmap

Each phase lists Objectives, Deliverables, Dependencies, Priority, Complexity, and a Validation Checklist.

### Phase 1 | Foundations & Contracts
- **Objectives** | Define `StreamEvent`, `AiRequest`, `IProviderStream`, canonical error taxonomy.
- **Deliverables** | `shared/types.ts`, `shared/errors.ts`, Zod schemas, ADR on transports.
- **Dependencies** | PAL contracts (00v).
- **Priority** | P0 | **Complexity** | Medium.
- **Validation** | Contract snapshot tests; docs published; provider adapters compile against interface.

### Phase 2 | SSE Transport + Single-Provider GA
- **Objectives** | SSE endpoint, one adapter (Lovable Gateway / OpenAI-compatible), full pipeline.
- **Deliverables** | `/v1/ai/stream` (SSE), normalizer, aggregator, dispatcher, persistence to `stream_sessions`/`stream_events`.
- **Dependencies** | Phase 1, Supabase Edge Function baseline.
- **Priority** | P0 | **Complexity** | High.
- **Validation** | TTFT p95 < 1s in staging; recorded fixture golden tests; RLS verified.

### Phase 3 | Cancellation, Timeouts, Resume
- **Objectives** | Abort semantics, resume tokens, `Last-Event-ID`.
- **Deliverables** | Cancel endpoint, resume flow, ring buffer, stuck-session reaper.
- **Dependencies** | Phase 2.
- **Priority** | P0 | **Complexity** | High.
- **Validation** | Chaos tests: kill client and reconnect; partial output preserved; server abort forwarded to provider.

### Phase 4 | Multi-Provider Normalization
- **Objectives** | Add Gemini, Anthropic, OpenRouter adapters behind PAL.
- **Deliverables** | Adapters + capability declarations; golden traces per provider.
- **Dependencies** | Phase 2, PAL registry.
- **Priority** | P1 | **Complexity** | High.
- **Validation** | Canonical event equivalence across providers for the same prompt suite.

### Phase 5 | Structured JSON + Tool Calling Streams
- **Objectives** | Progressive JSON, tool-call fragment assembly, tool-result interleaving.
- **Deliverables** | JSON path deltas, tool executor integration.
- **Dependencies** | Phase 4.
- **Priority** | P1 | **Complexity** | Medium.
- **Validation** | Schema validation at completion; multi-tool agent traces pass.

### Phase 6 | Observability, Cost & Usage
- **Objectives** | Metrics, structured logs, OTEL traces, cost/usage rollups.
- **Deliverables** | Dashboards, alerts, `stream_metrics_daily`, budget enforcement.
- **Dependencies** | Phases 2-5.
- **Priority** | P1 | **Complexity** | Medium.
- **Validation** | SLO dashboards live; budget stop triggers verified.

### Phase 7 | WebSocket Transport + Bidirectional Control
- **Objectives** | WS transport, pause/resume/interrupt control frames.
- **Deliverables** | `/v1/ai/stream/ws`, control channel, connection registry.
- **Dependencies** | Phase 3.
- **Priority** | P2 | **Complexity** | Medium.
- **Validation** | Interactive agent interruption < 250 ms.

### Phase 8 | Multi-Region & Redis Session Registry
- **Objectives** | Horizontal scale, cross-instance resume, region-aware routing.
- **Deliverables** | Redis connection registry, sticky routing, region config.
- **Dependencies** | Phases 3, 7.
- **Priority** | P2 | **Complexity** | High.
- **Validation** | Resume across instances; multi-region failover drill.

### Phase 9 | Multimodal Streaming
- **Objectives** | Image / audio / video streaming events with Storage handoff.
- **Deliverables** | `delta.image|audio|video` events, storage upload pipeline.
- **Dependencies** | Phase 4.
- **Priority** | P2 | **Complexity** | High.
- **Validation** | End-to-end vision + TTS demos; bandwidth accounting.

### Phase 10 | Voice / Live / MCP / Agents at Scale
- **Objectives** | Realtime voice sessions, MCP streams, multi-agent orchestration.
- **Deliverables** | WS bidirectional profiles, MCP adapter, agent budget/step controls.
- **Dependencies** | Phases 7-9.
- **Priority** | P3 | **Complexity** | High.
- **Validation** | Sustained voice sessions with <200 ms round-trip; MCP interop tests.

---

## 24. Future Readiness

The Streaming Response Engine is designed so the following capabilities plug in without rewriting the core:

- **Multi-Agent Streaming** | Parent/child `stream_sessions` with shared trace context and combined budget envelopes.
- **Live Collaboration** | Multi-subscriber fanout via connection registry; per-subscriber sequences with a shared source-of-truth stream.
- **Voice Streaming** | WS bidirectional profile with audio in/out framing; canonical `delta.audio` events; barge-in via control frames.
- **Video Streaming** | Keyframe + delta encoding over WS; Storage-backed segment refs in canonical events.
- **Real-Time Translation** | Pipeline stage inserted between normalizer and dispatcher; per-language sequences supported.
- **MCP Integration** | MCP adapter presents remote tools as `IProviderStream`; tool streams flow through the same canonical events.
- **Workflow Automation** | Streams are first-class workflow steps; downstream steps can consume `session.completed` webhooks or subscribe live.
- **Multi-region Deployment** | Region-aware session registry and provider pools; residency policy enforced per workspace.
- **Enterprise AI Governance** | Policy hooks at moderator + formatter stages; auditable overrides; per-tenant retention and DLP.
- **Future AI Providers** | Add an adapter, declare capabilities in the Provider Registry, ship. No changes above the PAL.

---

**End of Blueprint** | This document is the single source of architectural truth for the Streaming Response Engine. Downstream engineering teams should treat contracts in §4–§7, database shapes in §12, and folder layout in §13 as normative; other sections are guidance with enforced SLOs and checklists.
