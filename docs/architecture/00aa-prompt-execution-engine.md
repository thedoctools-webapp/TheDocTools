# 00aa. Prompt Execution Engine | Architecture Blueprint

Owner: Principal AI Solutions Architecture
Audience: Senior backend, platform, SRE, and AI engineers
Horizon: 2026 → 2030
Stack of record: React 18 + Vite + TypeScript (Lovable) | Supabase (Postgres 15, Edge Functions on Deno, Realtime, Storage) | Provider Abstraction Layer (PAL) | Streaming Response Engine (SRE)
Related modules: `00r-ai-model-selection.md`, `00v-ai-provider-abstraction.md`, `00w-openai-integration.md`, `00x-gemini-integration.md`, `00y-openrouter-integration.md`, `00z-streaming-response.md`, `15-ai.md`, `17-observability.md`

---

## 1. Prompt Execution Engine Overview

### 1.1 Purpose
The Prompt Execution Engine (PEE) is the single orchestration layer through which every AI request in the platform flows. Business modules (Chat, Writer, Vision, OCR, Agents, RAG, Workflows, MCP tools, Marketplace) submit a declarative `ExecutionRequest`; the PEE resolves prompts, assembles context, applies policy, selects provider and model via the PAL, executes (sync / async / streaming), meters usage, and returns a canonical `ExecutionResult`.

### 1.2 Business value
- **One control plane** | Governance, budgets, moderation, and auditing are enforced in one place instead of scattered across features.
- **Portfolio economics** | Central routing enables cost/latency/quality trade-offs across providers, cutting AI spend without touching product code.
- **Faster product velocity** | New AI surfaces ship by submitting a prompt template + variables; no provider knowledge required.
- **Enterprise readiness** | Every execution is authenticated, authorized, rate-limited, metered, logged, and auditable — the baseline for SOC 2, HIPAA, and EU AI Act obligations.

### 1.3 Technical value
- **Provider independence** | Modules never import provider SDKs; the PAL and Provider Registry are the only surfaces that know provider specifics.
- **Composability** | Pipeline of small, ordered, pure-ish middlewares (Chain of Responsibility) — each independently testable and swappable.
- **Determinism where it matters** | Versioned prompts + pinned models + captured variables make executions reproducible for eval and audit.
- **Uniform observability** | Every stage emits the same event shape, keyed by `execution_id` and `trace_id`.

### 1.4 Execution lifecycle (summary)
Request → AuthN/AuthZ → Rate/Quota → Validate → Resolve prompt & variables → Assemble context → Select model/provider → Transform to provider request → Execute (sync/async/stream via PAL + SRE) → Validate response → Format output → Meter + bill + log + audit → Return result / emit events.

### 1.5 Enterprise AI orchestration strategy
- **Declarative over imperative** | Callers describe *what* they want (task, template, variables, output schema, budget), not *how* to call a provider.
- **Policy-as-data** | Safety, budget, retention, PII, and routing policies live in tables/flags, not code.
- **Everything is metered** | No unmetered path to any provider. Ever.
- **Streaming-first** | The default execution mode is streaming through the SRE; batch is an opt-in.
- **Zero provider knowledge above PAL** | Enforced by lint rule and code review.

---

## 2. Overall Architecture

```
        Frontend (React) ─────────┐
                                  │
   REST APIs (Edge Functions) ────┼──────► PEE Entry (controllers)
                                  │             │
                Auth (Supabase JWT) + RBAC (has_permission)
                                  │             │
                                  ▼             ▼
                        +----------------------------+
                        |  Execution Pipeline        |
                        |  (Chain of Responsibility) |
                        +--------------+-------------+
                                       │
     ┌───────────────┬─────────────────┼─────────────────┬───────────────┐
     ▼               ▼                 ▼                 ▼               ▼
Prompt Store   Context Manager   Model Selector   Safety/Policy    Cost/Budget
(templates,    (sessions,        (via 00r)        (moderation,     (per-tenant
 versions)      memory, RAG)                       DLP, guardrails) budgets)
     │               │                 │                 │               │
     └───────────────┴────────┬────────┴─────────────────┘               │
                              ▼                                          │
                    +----------------------+                             │
                    | Provider Abstraction |◄────────────────────────────┘
                    | Layer (PAL)          |
                    +----------+-----------+
                               │
      ┌───────────┬────────────┼─────────────┬────────────┐
      ▼           ▼            ▼             ▼            ▼
    OpenAI     Gemini      Anthropic     OpenRouter   Future/MCP
                               │
                               ▼
                    +----------------------+
                    | Streaming Response   |
                    | Engine (SRE)         |
                    +----------+-----------+
                               │
     ┌───────────────┬─────────┼─────────┬─────────────┬────────────┐
     ▼               ▼         ▼         ▼             ▼            ▼
  Postgres      Cache      Queue     Notifications  Analytics    Billing
 (executions,  (Redis)   (workers)                                Monitoring
  history,                                                        Logging
  usage)
```

Integration points:

| Surface | Role |
| --- | --- |
| **Frontend** | Submits `ExecutionRequest` via REST/SSE/WS. Never sees provider fields. |
| **REST APIs** | Thin controllers over the pipeline; versioned (`/v1/ai/execute`, `/v1/ai/executions/:id/...`). |
| **Authentication** | Supabase JWT verified on every entry and every resume. |
| **RBAC** | `has_permission(uid, 'ai.execute')`, per-surface scopes (`ai.chat`, `ai.image`, `ai.embed`), tool scopes for agents. |
| **AI Provider Layer (PAL)** | Selects adapter, executes, returns canonical stream/response. |
| **Provider Registry** | Declares capabilities, health, regions, and pricing metadata. |
| **Model Registry** | `ai_models` catalog (00r) with capabilities, price, context window, safety class. |
| **Workflow Engine** | Submits executions as workflow steps; awaits results or subscribes to streams. |
| **Database (Postgres)** | Persists executions, history, templates, sessions, usage. |
| **Caching (Redis, future)** | Prompt-hash cache, embedding cache, idempotency keys, session state. |
| **Queue System (workers)** | Async jobs, batch, scheduled, retries, agent loops. |
| **Notifications** | On completion/failure per user preferences (`notify_ai_run_finished` pattern). |
| **Analytics** | Consumes `execution_events` for KPIs (TTFT, tokens/sec, success rate, cost/execution). |
| **Billing** | Reads `ai_usage_records` and enforces budgets pre-dispatch. |
| **Monitoring / Logging** | Metrics + structured logs + OTEL traces per execution; see §16-17. |

---

## 3. Execution Pipeline

The pipeline is a chain of ordered middlewares. Each takes an `ExecutionContext`, may mutate it, may short-circuit with a canonical error, and passes to the next. Every stage emits an `execution_events` row with `stage`, `elapsed_ms`, and `outcome`.

1. **Request Received** | Controller parses body, attaches `execution_id`, `idempotency_key`, `trace_id`.
2. **Authentication** | Supabase JWT → resolve `user_id`, `workspace_id`, `roles`.
3. **Authorization** | `has_permission` for the surface and tools; feature flag check.
4. **Rate Limiting** | Token bucket per (user, workspace, model, surface) via `check_rate_limit`.
5. **Quota Validation** | Plan-level limits (daily/monthly requests, tokens, cost) via `ai_credits` + budgets.
6. **Input Validation** | Zod schemas for `ExecutionRequest`; hard caps (prompt length, message count, tool count, attachment size).
7. **Prompt Validation** | If `prompt_id` supplied, resolve to a versioned template row; verify workspace access; verify variables schema.
8. **Template Resolution** | Load template body + variables spec + version; pin `prompt_version` into the execution record.
9. **Variable Injection** | Safe render (escape / typed) into the template; reject unresolved variables.
10. **Context Loading** | Session history, workspace context, user memory, file references, RAG chunks (see §5).
11. **Conversation History** | Compact per policy (windowing / summarization) to fit target context window.
12. **Model Selection** | Apply routing policy (00r): manual override → task/capability → cost/latency/quality → fallbacks.
13. **Provider Selection** | PAL selects adapter for the chosen model; health-check and region gate.
14. **Request Transformation** | Compose provider-agnostic `AiRequest` (messages, tools, response_format, safety, budget).
15. **Execution** | Sync `generate`, async job enqueue, or streaming through SRE.
16. **Streaming** | If streaming, pipe canonical `StreamEvent`s to client; SRE owns transport.
17. **Response Validation** | Structured schema validation, tool-call assembly, safety checks on output.
18. **Output Formatting** | Redaction, citation formatting, watermarking, PII masking per policy.
19. **Usage Tracking** | Persist tokens, media units, duration to `ai_usage_records`.
20. **Cost Tracking** | Compute cost via model catalog; debit `ai_credits`, write `ai_credit_ledger`.
21. **Logging** | Structured completion log with `trace_id`, PII scrubbed.
22. **Analytics** | Emit KPI events; feed rollups.
23. **Audit Logging** | Write `execution_audit_logs` for policy-relevant events (safety trips, admin overrides).
24. **Completion** | Finalize `executions` row; emit `execution.completed`; fire notifications and webhooks.

Each middleware is single-responsibility, sync or async, and MUST be idempotent when replayed.

---

## 4. Prompt Management

Every prompt executed by the platform is either:
- **Raw** | Ad-hoc string from the caller (only allowed for authenticated dev/admin surfaces and playgrounds).
- **Templated** | A versioned row in `ai_prompts` with variables spec, category, and metadata.

Supported concepts:

| Concept | Model |
| --- | --- |
| **Raw prompts** | Passed inline; still validated, moderated, and metered. |
| **Prompt templates** | Handlebars-safe / Mustache-safe DSL; no arbitrary code execution. |
| **System prompts** | Prepended per surface; can be layered (platform → workspace → tool). |
| **User prompts** | End-user input; always treated as untrusted data. |
| **Developer prompts** | Instructional prompts owned by product teams; templated + versioned. |
| **Dynamic variables** | Typed variables (string, number, boolean, enum, array, object) with defaults and validators. |
| **Reusable templates** | Templates can `include` other templates (whitelisted) to share safety preambles. |
| **Versioned prompts** | Every save creates a new immutable version; executions pin `(prompt_id, version)`. |
| **Prompt metadata** | Owner, category, tags, safety class, target model class, expected output schema. |
| **Prompt categories** | Chat, Writing, Code, Vision, OCR, Translation, Agent, RAG, Embedding, Image, Audio. |
| **Localization** | Per-locale template bodies keyed by `(prompt_id, version, locale)` with fallback to base locale. |

Governance:
- Templates are workspace-scoped by default; platform templates are read-only to workspaces.
- Publishing a new version requires `ai.prompts.write`; breaking changes require `ai.prompts.admin`.
- Every execution stores the exact rendered prompt hash for reproducibility.

---

## 5. Context Management

Context is the second half of an execution — what the model sees in addition to the prompt.

| Context type | Source | Lifetime |
| --- | --- | --- |
| **Conversation history** | `messages` (per session) | Session |
| **Session context** | Ephemeral `sessions.metadata` | Session |
| **User context** | Profile prefs, memory items | User |
| **Team context** | Workspace prefs, glossary, tone | Workspace |
| **Application context** | Feature-specific state (current doc, current file) | Request |
| **Knowledge context** | RAG chunks from vector store | Request (retrieved) |
| **File context** | Attachments streamed through Storage → PAL | Request |
| **Memory context** | Long-term user/agent memory items | User / Agent |
| **Temporary context** | Scratchpad within a multi-step run | Execution |
| **Persistent context** | Pinned/starred items always injected | User / Workspace |

Context Window Optimization strategy (owned by `context/` module):
- **Budget-first** | Given a target model, compute `available_tokens = context_window - reserved_output - safety_margin`.
- **Priority ranking** | System > current user turn > pinned > recent history > RAG > memory > older history.
- **Compression tactics** | Rolling summarization for old turns, semantic dedupe for RAG, chunk re-ranking, tool-result truncation.
- **Cache-friendly ordering** | Stable prefixes (system + pinned) first to maximize provider prompt-caching hits.
- **Overflow policy** | If still over budget → drop lowest-priority buckets first; if input alone exceeds budget → return `413 context_overflow` with hints.

---

## 6. Execution Modes

| Mode | When | Mechanism |
| --- | --- | --- |
| **Synchronous** | Small, latency-sensitive calls (classification, structured extraction). | HTTP request/response; single edge invocation. |
| **Asynchronous jobs** | Long generations, agent runs, batch enrichments. | Job enqueued to queue; caller polls `/executions/:id` or subscribes to Realtime. |
| **Background processing** | Fire-and-forget (indexing, summarization, embedding backfill). | Queue worker; no client channel. |
| **Streaming responses** | Default for chat, writer, code, reasoning. | Handed to the Streaming Response Engine (00z); canonical `StreamEvent`s. |
| **Batch processing** | Bulk operations over rows/files. | Batch API (per provider where available) or worker fan-out with concurrency caps. |
| **Scheduled execution** | Cron/interval executions (daily digests, scheduled reports). | Scheduler enqueues; treated as async. |
| **Webhook execution** | Executions triggered by external events. | Signed webhook → validated → normal pipeline. |
| **Workflow execution** | Nodes in a workflow graph. | Workflow engine calls PEE; can await sync, subscribe to streams, or gather batches. |

All modes share the exact same pipeline; only stages 15-16 differ in transport/dispatch.

---

## 7. Provider & Model Selection

Selection is a pure function over `(request, policy, registry snapshot, health)` and is delegated to the Model Selector (00r). Options:

| Strategy | Rule |
| --- | --- |
| **Manual selection** | Caller specifies `model` (exact catalog id); selector verifies capabilities and access. |
| **Automatic selection** | Caller specifies `task` (`chat`, `code`, `vision`, `embed`, `translate`, `agent`); selector picks best-fit. |
| **Task-based routing** | Task → shortlist from registry filtered by capability. |
| **Capability-based routing** | Requires tool-calling / vision / JSON strict / long-context → filter. |
| **Cost optimization** | Choose lowest-cost model meeting quality floor for the task. |
| **Latency optimization** | Prefer models/regions with lowest recent p95 latency. |
| **Quality optimization** | Prefer models with highest eval score on the task class. |
| **Regional selection** | Enforce workspace data-residency (EU-only, US-only) via provider region tags. |
| **Fallback models** | Ordered fallback list; selector emits the primary + fallbacks to the adapter, which honors them natively where supported (OpenRouter `models: [...]`) or via retry-on-error otherwise. |

Selection outputs are logged (`selection_reason`, `primary_model`, `fallbacks`) so routing behavior is auditable and eval-driven.

---

## 8. Prompt Processing

Preprocessing runs between Template Resolution and Execution.

| Step | Purpose |
| --- | --- |
| **Input sanitization** | Strip control chars, normalize Unicode, cap length, remove disallowed patterns. |
| **Variable resolution** | Type-check variables against template spec; coerce or reject. |
| **Template rendering** | Safe DSL render; no arbitrary code, no filesystem, no network. |
| **Token estimation** | Local tokenizer approximation; used for budget checks + selector heuristics. Marked `estimated=true` when authoritative provider count is not yet known. |
| **Prompt optimization** | Optional passes: dedupe context, collapse whitespace, strip redundant citations. |
| **Context compression** | See §5 (rolling summary, re-ranking). |
| **Prompt validation** | Zod validation of assembled `AiRequest`; reject if any provider-invalid combination (e.g., unsupported tool kind for chosen model). |
| **Content policies** | Moderation pre-check (self-hosted + provider); classify sensitivity; enforce PII/DLP rules for the tenant. |

Prompt-injection defenses:
- User content is always wrapped as data (delimited, escaped) inside the system prompt scaffold.
- Tool-call arguments produced by the model are validated against tool schemas before execution.
- Model output that requests privileged actions is never auto-honored — actions require `needsApproval` where mutating.

---

## 9. Response Processing

Every response — streamed or not — is normalized to `ExecutionResult`:

| Field | Notes |
| --- | --- |
| `execution_id`, `status`, `finish_reason` | Terminal state. |
| `output.text` | Assembled text (for chat/writer/code). |
| `output.json` | Parsed + schema-validated for structured surfaces. |
| `output.tool_calls[]` | Assembled tool invocations (name, args, result). |
| `output.reasoning` | Optional reasoning trace (may be redacted by policy). |
| `output.media[]` | Storage refs for images, audio, video. |
| `output.embeddings[]` | Vector arrays for embed surface. |
| `output.citations[]` | RAG citations with source ids. |
| `metadata` | Provider id, model id, region, latency, cache flags. |
| `usage` | Tokens (in/out/reasoning/cached), media units, duration, bandwidth. |

Streaming variants use SRE's canonical `StreamEvent` types (see 00z §4). Structured JSON is validated at `session.completed`; on failure, we emit a `warning` and preserve the partial JSON in `executions.partial_output` for observability.

---

## 10. Execution State Machine

```
     Pending ─► Queued ─► Preparing ─► Executing ┬─► Streaming ─┐
                                                 │              │
                                                 └──────────────┴─► Completed
                                                        │
                                          ┌─────────────┼───────────────┐
                                          ▼             ▼               ▼
                                      Cancelled      Failed          TimedOut
                                                       │
                                                       ▼
                                                    Retried ─► (re-enter Preparing)
```

Transitions:
- `Pending → Queued` | Async modes only; sync jumps to `Preparing`.
- `Queued → Preparing` | Worker picks up job; validation and context loading begin.
- `Preparing → Executing` | Provider call issued.
- `Executing → Streaming` | First chunk received (streaming mode).
- `Streaming → Completed` | Terminal event from provider; SRE finalization succeeds.
- `Executing/Streaming → Cancelled` | Client cancel or admin cancel; abort propagated to provider.
- `Executing/Streaming → Failed` | Non-retryable error (schema violation, safety block, quota, permission).
- `Executing/Streaming → TimedOut` | Wall-clock or idle timeout exceeded.
- `Failed/TimedOut → Retried` | Transient class (5xx, 429, network) within retry budget; re-enters `Preparing`.
- All terminal states (`Completed`, `Cancelled`, `Failed`, `TimedOut`) trigger cleanup: finalize usage, emit events, release resources.

Every transition is a row in `execution_events` with `from_state`, `to_state`, `reason`, `attempt`.

---

## 11. REST API Architecture

All endpoints versioned, JWT-authenticated, rate-limited, idempotent on POST.

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/v1/ai/execute` | POST | Sync or async execution. Body: `ExecutionRequest`. Returns `ExecutionResult` (sync) or `{execution_id, status}` (async). |
| `/v1/ai/execute/stream` | POST (SSE) | Streaming execution via SRE. |
| `/v1/ai/execute/ws` | GET (WS) | Bidirectional streaming for voice/agents. |
| `/v1/ai/executions/:id/cancel` | POST | Cancel. |
| `/v1/ai/executions/:id/retry` | POST | Retry a failed execution (bounded). |
| `/v1/ai/executions/:id` | GET | Status + result. |
| `/v1/ai/executions` | GET | History (paginated). |
| `/v1/ai/usage` | GET | Rollups per user/workspace/model. |
| `/v1/ai/prompts` | CRUD | Prompt templates + versions. |
| `/v1/ai/prompts/:id/test` | POST | Test a template against a model without persisting billing effects (dev-only). |
| `/v1/ai/health` | GET | Provider health, queue depth, active executions (admin). |

Headers: `Authorization`, `Idempotency-Key`, `X-Trace-Id`, `X-Locale`, `X-Workspace-Id`. Errors follow the canonical envelope `{ error: { code, message, retryable, provider_hint, trace_id } }`.

---

## 12. Database Design

All tables live in `public`, ship with `GRANT` + `ENABLE RLS` + policies scoped to `auth.uid()` and workspace membership. High-volume tables are partitioned by month.

| Table | Purpose | Key columns |
| --- | --- | --- |
| `executions` | One row per execution (sync/async/stream). | `id uuid pk`, `user_id`, `workspace_id`, `surface`, `mode`, `status`, `prompt_id?`, `prompt_version?`, `model`, `provider`, `region`, `started_at`, `first_byte_at`, `completed_at`, `duration_ms`, `finish_reason`, `cost_cents`, `tokens_in`, `tokens_out`, `reasoning_tokens`, `cached_tokens`, `idempotency_key`, `trace_id`, `parent_execution_id?`, `partial_output jsonb`, `error jsonb`. |
| `execution_events` (partitioned monthly) | Stage transitions + lifecycle events. | `id bigint pk`, `execution_id`, `sequence`, `stage`, `from_state`, `to_state`, `payload jsonb`, `created_at`. |
| `execution_history` (view / rollup) | Per-user/workspace summary. | `execution_id`, `summary`, `tags[]`, `created_at`. |
| `execution_states` | Current state snapshot for fast lookup (hot path). | `execution_id pk`, `state`, `updated_at`. |
| `ai_prompts` | Prompt templates (workspace-scoped). | `id`, `workspace_id?`, `slug`, `category`, `owner_id`, `is_platform`, `created_at`. |
| `ai_prompt_versions` | Immutable versions. | `id`, `prompt_id`, `version int`, `body`, `variables_spec jsonb`, `output_schema jsonb`, `safety_class`, `locale`, `created_by`, `created_at`. |
| `ai_prompt_variables` | Reusable variable defs (typed, validated). | `id`, `prompt_id?`, `name`, `type`, `spec jsonb`. |
| `sessions` | Conversation sessions. | `id`, `user_id`, `workspace_id`, `surface`, `title`, `metadata jsonb`, `created_at`, `updated_at`. |
| `conversation_messages` | Session turns. | `id`, `session_id`, `role`, `content jsonb`, `tokens`, `created_at`. |
| `conversation_context` | Pinned/persistent context items per session. | `id`, `session_id`, `kind`, `payload jsonb`, `priority`, `created_at`. |
| `ai_usage_records` | Finalized usage per execution (billing source of truth). | `id`, `execution_id`, `user_id`, `workspace_id`, `provider`, `model`, `tokens_in`, `tokens_out`, `reasoning_tokens`, `cached_tokens`, `media_units jsonb`, `duration_ms`, `bandwidth_bytes`, `cost_cents`, `currency`, `created_at`. |
| `execution_metadata` | Provider metadata, cache flags, routing decisions. | `execution_id pk`, `routing jsonb`, `provider_metadata jsonb`, `moderation jsonb`. |
| `execution_audit_logs` | Policy-relevant events (admin cancels, safety trips, budget stops). | `id`, `actor_id`, `execution_id`, `action`, `reason`, `diff jsonb`, `created_at`. |

Indexes: `executions(user_id, started_at desc)`, `executions(workspace_id, started_at desc)`, `executions(status) WHERE status IN ('pending','queued','preparing','executing','streaming')`, `execution_events(execution_id, sequence)`, `ai_usage_records(workspace_id, created_at desc)`, `ai_prompt_versions(prompt_id, version desc)`.

Retention: `execution_events` 30 days, `executions` + `ai_usage_records` 365 days, prompts + versions indefinite, audit logs 400 days (SOC 2).

---

## 13. Folder Structure

```
ai/
└── execution/
    ├── engine/
    │   ├── executor.ts               # Orchestrates the pipeline for one request
    │   ├── stateMachine.ts           # Canonical transitions
    │   └── policies/                 # Retry, timeout, budget, safety
    ├── pipeline/
    │   ├── chain.ts                  # Chain of Responsibility composer
    │   ├── stages/                   # One file per middleware stage (auth, rate, validate, ...)
    │   └── errors.ts                 # Canonical error taxonomy
    ├── processors/
    │   ├── inputSanitizer.ts
    │   ├── templateRenderer.ts
    │   ├── variableResolver.ts
    │   ├── tokenEstimator.ts
    │   ├── moderator.ts
    │   └── outputFormatter.ts
    ├── templates/
    │   ├── promptStore.ts            # Load templates + versions from Postgres
    │   ├── includes.ts               # Whitelisted template composition
    │   └── locales.ts
    ├── variables/
    │   ├── types.ts
    │   ├── validators.ts
    │   └── defaults.ts
    ├── context/
    │   ├── assembler.ts              # Compose final message list
    │   ├── windowOptimizer.ts        # Budget + priority + compression
    │   ├── summarizer.ts             # Rolling summarization for history
    │   ├── ragAdapter.ts             # Retrieve + rerank chunks
    │   └── memory.ts                 # User/agent memory items
    ├── sessions/
    │   ├── sessionRepo.ts
    │   ├── messagesRepo.ts
    │   └── persistence.ts            # Save turns atomically with executions
    ├── routing/
    │   ├── selector.ts               # Model/provider selection (uses Provider Registry + 00r)
    │   ├── policies.ts               # Cost/latency/quality/regional policies
    │   └── fallbacks.ts
    ├── providers/                    # Contracts only; concrete adapters live in PAL
    │   ├── contracts.ts
    │   └── registryClient.ts
    ├── services/
    │   ├── executionService.ts       # Public entry (called by controllers)
    │   ├── usageService.ts
    │   ├── costService.ts
    │   ├── budgetService.ts
    │   ├── auditService.ts
    │   └── notificationService.ts
    ├── repositories/
    │   ├── executionsRepo.ts
    │   ├── eventsRepo.ts
    │   ├── promptsRepo.ts
    │   └── usageRepo.ts
    ├── validators/
    │   ├── requestSchemas.ts         # Zod for ExecutionRequest
    │   ├── responseSchemas.ts        # Zod for ExecutionResult
    │   └── promptSchemas.ts
    ├── controllers/
    │   ├── execute.ts
    │   ├── stream.ts
    │   ├── cancelRetry.ts
    │   ├── status.ts
    │   ├── history.ts
    │   ├── usage.ts
    │   └── prompts.ts
    ├── middleware/
    │   ├── auth.ts
    │   ├── rbac.ts
    │   ├── rateLimit.ts
    │   ├── idempotency.ts
    │   ├── tracing.ts
    │   └── errorMapper.ts
    ├── events/
    │   ├── bus.ts                    # Emit execution.* events
    │   ├── handlers/                 # notifications, webhooks, analytics
    │   └── schemas.ts
    ├── jobs/
    │   ├── asyncExecutor.ts          # Queue worker for async mode
    │   ├── batchExecutor.ts
    │   ├── scheduler.ts
    │   ├── stuckReaper.ts            # Fail stuck executions past timeout
    │   └── retryPlanner.ts
    ├── tests/
    │   ├── unit/
    │   ├── integration/
    │   ├── pipeline/                 # Golden pipeline traces
    │   ├── providers/                # Recorded provider fixtures
    │   ├── streaming/
    │   ├── performance/
    │   ├── security/
    │   └── regression/
    └── shared/
        ├── types.ts                  # ExecutionRequest, ExecutionResult, ExecutionContext
        ├── errors.ts                 # Canonical error codes
        ├── logger.ts
        └── metrics.ts
```

Directory purposes:
- **engine/** | Orchestration, state machine, policy application.
- **pipeline/** | The ordered middleware chain and its stages.
- **processors/** | Pure transforms used by stages.
- **templates/, variables/** | Prompt template storage and variable typing.
- **context/** | Everything about assembling and compressing model context.
- **sessions/** | Conversation persistence.
- **routing/** | Model/provider selection.
- **providers/** | Contract facing PAL — no provider SDKs here.
- **services/** | Domain services used across the module.
- **repositories/** | DB access (Postgres via Supabase).
- **validators/** | Zod schemas.
- **controllers/** | HTTP/WS entry points; thin.
- **middleware/** | Cross-cutting concerns.
- **events/** | Domain event bus + handlers.
- **jobs/** | Queue workers for async/batch/scheduled/retry.
- **tests/** | All tiers.
- **shared/** | Cross-cutting types, errors, logger, metrics.

---

## 14. Security

- **Authentication** | Supabase JWT required; no anonymous paths to the engine.
- **RBAC** | `ai.execute` scope by default; per-surface (`ai.chat`, `ai.image`, `ai.embed`, `ai.agent`) and per-tool scopes.
- **Prompt-injection protection** | User content wrapped as data; system prompts non-overridable; tool arguments schema-validated; privileged actions gated by `needsApproval`.
- **Input validation** | Zod at edge + hard caps + content-type checks; reject oversize attachments before Storage upload.
- **Secret management** | `LOVABLE_API_KEY` and BYOK secrets never leave server-side; per-workspace BYOK stored via `add_secret`; envelope-encrypted BYO keys for enterprise providers.
- **Sensitive data masking** | PII detector runs on inputs and outputs per tenant policy; masked before logs, analytics, and — optionally — before provider dispatch (DLP mode).
- **Encryption** | TLS 1.3 in transit; AES-256 at rest. Storage-backed attachments signed URLs with short TTL.
- **Audit logging** | `execution_audit_logs` on admin cancels, budget stops, safety trips, policy overrides, BYOK usage.
- **OWASP** | Injection defenses, size/rate limits, secure headers, dependency scans, no server-side echoing of provider errors that could leak keys.

---

## 15. Performance

- **Connection pooling** | HTTP/2 keep-alive to providers via pooled `undici` agents per (provider, region).
- **Response streaming** | Default mode is streaming; sync mode is opt-in.
- **Prompt caching** | Provider prompt-caching enabled where supported (Gemini `cachedContent`, Anthropic prompt-cache); stable prefixes ordered first.
- **Execution caching** | Optional idempotency + result cache keyed by `sha256(canonicalize(AiRequest))`; skipped for non-deterministic requests.
- **Queue optimization** | Priority lanes: `interactive`, `background`, `batch`; workers per lane; concurrency caps per (workspace, model).
- **Parallel processing** | Persistence, analytics, notifications run in parallel via `Promise.all`; never block the hot path.
- **Lazy loading** | Templates + registry snapshots cached in-process with 60s TTL and pub/sub invalidation.
- **Compression** | `Content-Encoding: gzip` on responses; `permessage-deflate` on WS.

Targets: pipeline overhead p95 < 40 ms (excluding provider), TTFT p95 < 1s for interactive streams, memory per active execution < 1 MB.

---

## 16. Monitoring

Metric names `execution.<domain>.<name>` with dimensions `surface`, `provider`, `model`, `workspace_tier`, `mode`.

| Metric | Type | Alert |
| --- | --- | --- |
| `execution.throughput` | counter | Regional saturation vs capacity plan. |
| `execution.time_ms` | histogram | p95 > SLO per surface. |
| `execution.ttft_ms` | histogram | p95 > 1500 ms for 10 min. |
| `execution.provider.latency_ms` | histogram | Per-provider deviation from baseline. |
| `execution.success_rate` | ratio | < 98% for 15 min. |
| `execution.failure_rate` | ratio | > 2% for 5 min. |
| `execution.queue_depth` | gauge | > threshold per lane. |
| `execution.streaming.active` | gauge | Concurrency near cap. |
| `execution.api.latency_ms` | histogram | p95 > SLO per endpoint. |

Dashboards: Executive overview, Per-surface funnel, Provider health, Cost per execution, Prompt template performance, Tenant top-N.

---

## 17. Logging & Auditing

Structured JSON, PII-scrubbed. Every log carries `execution_id`, `trace_id`, `user_id?`, `workspace_id?`, `surface`, `provider`, `model`.

| Stream | Contents |
| --- | --- |
| **Execution logs** | Start/complete/cancel/fail with durations and tokens. |
| **Prompt logs** | `prompt_id`, `prompt_version`, rendered hash — not the rendered text by default (retention/PII). |
| **Response logs** | Output length, tool-call count, schema validation result, safety verdict. |
| **Provider logs** | Adapter name, region, retries, provider status codes, provider request id. |
| **Security logs** | Auth failures, RBAC denials, safety blocks, rate-limit hits, DLP masks. |
| **Audit logs** | `execution_audit_logs` for admin/policy events. |
| **Performance logs** | Stage latencies, queue waits, cache hits. |
| **Usage logs** | Final `ai_usage_records` mirrored to SIEM per enterprise contract. |

Retention aligns with `17-observability.md`; raw prompt text stored only when the workspace opts in (compliance mode).

---

## 18. Cost & Usage Tracking

- **Input / output / reasoning / context / cached tokens** | From provider usage where available; else local tokenizer estimate flagged `estimated=true`.
- **Execution cost** | Model catalog price × usage; OpenRouter authoritative cost taken from provider payload.
- **Provider cost** | Aggregated per provider for portfolio management.
- **Model cost** | Aggregated per model for model portfolio evaluation.
- **Rollups** | `ai_usage_daily`, `ai_usage_monthly`, `stream_metrics_daily`.
- **User / team / tenant / org** | All levels queryable via `/v1/ai/usage`.
- **Budget monitoring** | Pre-dispatch check vs workspace + user budgets; soft warnings at 80%, hard stop at 100%; over-budget requests return `402 budget_exceeded`.
- **Refunds** | Server-side failures (5xx, timeout before first token) auto-refund credits via `ai_credit_ledger` reverse entries.

---

## 19. Testing Strategy

| Tier | Coverage |
| --- | --- |
| **Unit** | Middleware stages, template rendering, variable validators, tokenizer, cost calculator, selector policies. |
| **Integration** | Full pipeline with mocked PAL; sync + async + stream modes; DB writes verified. |
| **Pipeline** | Golden traces of `execution_events` per surface asserted end-to-end. |
| **Provider** | Recorded fixtures per provider (VCR); happy path, mid-stream error, safety trip, tool sequences, structured JSON. |
| **Streaming** | See 00z §19 — reused. |
| **Performance** | Micro-benchmarks for hot paths; regression gates in CI. |
| **Security** | AuthZ negative tests, prompt-injection red team, resume-token tampering, oversize payloads, DLP evasion. |
| **Regression** | Prompt eval suite runs on every prompt version bump; blocks regressions vs baseline. |

Nightly load + stress in a dedicated environment; weekly full eval sweep across the prompt catalog.

---

## 20. Scalability

- **Millions of requests** | Stateless controllers behind an anycast LB; horizontal workers for async/batch; sharded queues per surface.
- **Enterprise customers** | Per-tenant concurrency caps, dedicated queue lanes, dedicated BYOK provider pools optional.
- **Multiple providers** | PAL fanout; provider pools sized independently; per-provider circuit breakers.
- **Thousands of concurrent executions** | Sync path is I/O-bound; async path scales with worker count and provider throughput.
- **Workflow Automation** | Executions are first-class workflow nodes; sub-executions inherit trace and budget.
- **AI Agents** | Multi-step runs modeled as parent + child executions with `stopWhen` step caps; safe cancellation of the tree.
- **Marketplace** | Third-party tools invoked through PEE only; capability + safety class enforced at registration.
- **Multi-tenancy** | RLS on every table; per-tenant rate/budget/model visibility; region residency.
- **Microservices migration** | The engine is a bounded context; extraction path: controllers stay at edge, engine + workers → dedicated service (gRPC), DB unchanged.

---

## 21. Common Anti-Patterns

| Anti-pattern | Failure mode | Avoid by |
| --- | --- | --- |
| **Direct provider calls** | Bypasses metering, safety, budgets. | Lint rule bans provider SDK imports outside PAL; code review; runtime guard on `LOVABLE_API_KEY`. |
| **Hardcoded prompts** | Impossible to eval, version, or A/B. | All non-trivial prompts go through `ai_prompts` with versions. |
| **No validation** | Provider 400s, injection, oversized bills. | Zod at edge + tokenizer estimate + budget pre-check. |
| **Poor context management** | Context overflow, garbage-in / garbage-out. | Central `context/` module with budget + priority + compression. |
| **No retry strategy** | Transient errors surface as hard failures. | Retry policy per error class with jitter + budget cap; idempotency keys. |
| **Weak error handling** | Provider stack traces leak to users. | Canonical error taxonomy; user-safe messages + `trace_id`. |
| **No usage tracking** | Bill shock, no per-tenant metering. | `ai_usage_records` on every terminal state; refunds on server failure. |
| **No observability** | Silent regressions in success rate / cost. | Golden SLOs + dashboards + burn-rate alerts. |
| **Blocking hot path** | DB write stalls streaming. | Dispatch first, persist async; never `await` non-critical I/O in hot path. |
| **Trusting model output for actions** | Prompt-injection → destructive actions. | `needsApproval` on mutating tools; schema validation on tool args. |

---

## 22. Enterprise Best Practices

- **Execution pipeline** | Small, ordered, pure-ish middlewares; every stage observable; every failure classifiable.
- **Architecture** | Contracts before code; provider knowledge stays in PAL; policy is data.
- **Security** | Least privilege, short-lived tokens, encrypted in transit and at rest, PII scrubbing by default.
- **Performance** | Measure TTFT and steady-state separately; regression-gate both; cache stable prefixes.
- **Scalability** | Design for horizontal fanout on day one; keep session/execution state externalizable.
- **Maintainability** | Versioned prompts, versioned models, versioned schemas; deprecation windows announced in advance.
- **Developer experience** | One-line SDK to run an execution; typed `ExecutionRequest`/`ExecutionResult`; local mocks with recorded fixtures; comprehensive OpenAPI.
- **Operational excellence** | Runbooks per failure mode; auto stuck-execution reaper; auto refunds; per-tenant status page hooks; monthly eval reports.

---

## 23. Implementation Roadmap

Each phase lists Objectives, Deliverables, Dependencies, Priority, Complexity, and a Validation Checklist.

### Phase 1 | Contracts + Sync Pipeline GA
- **Objectives** | Define `ExecutionRequest`/`ExecutionResult`/`ExecutionContext`; ship sync pipeline against Lovable Gateway.
- **Deliverables** | `shared/types.ts`, pipeline stages 1-14, `executions` + `execution_events` schema, `/v1/ai/execute` sync.
- **Dependencies** | PAL contracts (00v).
- **Priority** | P0 | **Complexity** | High.
- **Validation** | End-to-end sync execution with metering, RBAC, and audit; contract snapshot tests green.

### Phase 2 | Streaming Integration
- **Objectives** | Wire the pipeline to the Streaming Response Engine (00z).
- **Deliverables** | `/v1/ai/execute/stream`, SRE handoff, canonical event mapping, resume support.
- **Dependencies** | Phase 1, SRE Phase 2-3.
- **Priority** | P0 | **Complexity** | High.
- **Validation** | Cancel + resume flows; TTFT p95 < 1s in staging.

### Phase 3 | Prompt Templates + Versioning
- **Objectives** | `ai_prompts` + `ai_prompt_versions`; template renderer; variables; localization.
- **Deliverables** | Prompt CRUD API, template store, safe DSL, migration of hardcoded prompts.
- **Dependencies** | Phase 1.
- **Priority** | P0 | **Complexity** | Medium.
- **Validation** | Executions pin `(prompt_id, version)`; version rollback works; locale fallback works.

### Phase 4 | Context Management + Sessions
- **Objectives** | Sessions, messages, context assembler, window optimizer, summarizer.
- **Deliverables** | `sessions` + `conversation_messages` + `conversation_context`; context module; long-thread strategy.
- **Dependencies** | Phase 2.
- **Priority** | P0 | **Complexity** | High.
- **Validation** | Long conversations stay under context caps; cache-friendly ordering measurable.

### Phase 5 | Multi-Provider Routing
- **Objectives** | Model selector policies (cost/latency/quality/region); fallbacks.
- **Deliverables** | Router + Provider Registry integration; per-request routing logs; A/B hooks.
- **Dependencies** | Phase 1; PAL multi-provider (00w/00x/00y).
- **Priority** | P1 | **Complexity** | High.
- **Validation** | Routing decisions reproducible; portfolio dashboards live.

### Phase 6 | Async + Batch + Scheduled + Webhook
- **Objectives** | Queue-backed async, batch fanout, scheduler, webhook triggers.
- **Deliverables** | Workers, job model, `/v1/ai/executions/:id` status + Realtime; scheduler + cron.
- **Dependencies** | Phase 2.
- **Priority** | P1 | **Complexity** | High.
- **Validation** | Long jobs survive worker restarts; retries idempotent; scheduled runs on time.

### Phase 7 | Structured Outputs + Tool Calling + Agents
- **Objectives** | JSON strict, tool arg assembly, agent loops with step caps.
- **Deliverables** | Response validators, tool executor, agent controller with `needsApproval`.
- **Dependencies** | Phases 2, 5.
- **Priority** | P1 | **Complexity** | High.
- **Validation** | Multi-tool traces pass; schema validation gates persistence.

### Phase 8 | Observability, Cost, Budgets
- **Objectives** | Metrics/logs/traces; cost/usage rollups; budget enforcement.
- **Deliverables** | Dashboards, alerts, `ai_usage_daily`, budget stops, refunds.
- **Dependencies** | Phases 1-7.
- **Priority** | P1 | **Complexity** | Medium.
- **Validation** | SLOs live; budget stop + refund verified end-to-end.

### Phase 9 | RAG + Vector Context
- **Objectives** | RAG adapter, chunk retrieval + rerank, citation formatting.
- **Deliverables** | `context/ragAdapter.ts`; pgvector/vector-DB integration; citation output.
- **Dependencies** | Phase 4.
- **Priority** | P2 | **Complexity** | High.
- **Validation** | Grounded answers with citations; recall/precision measured.

### Phase 10 | Multi-Agent + MCP + Multi-Region
- **Objectives** | Agent orchestration, MCP tool ingestion, multi-region routing + residency.
- **Deliverables** | Parent/child executions, MCP adapter (via PAL), region-aware selector.
- **Dependencies** | Phases 5, 7.
- **Priority** | P2 | **Complexity** | High.
- **Validation** | Cross-region failover drill; MCP interop tests; agent budget/step caps enforced.

---

## 24. Future Readiness

The Prompt Execution Engine is designed so the following capabilities plug in without rewriting the core:

- **AI Agents** | Parent/child executions with shared trace + budget; `stopWhen` step caps; safe cancellation of subtree.
- **Multi-Agent Orchestration** | Multiple agents share a session; message bus over the domain event bus; permissions per agent.
- **MCP Servers** | MCP adapters expose remote tools as first-class tools through PAL; PEE treats them like any tool.
- **RAG Pipelines** | `context/ragAdapter.ts` is a plug point; swap vector DBs (pgvector, Pinecone, Weaviate) without touching stages.
- **Workflow Automation** | Executions are workflow nodes; workflows can await, batch, or subscribe.
- **Vector Databases** | Provider Registry declares vector capability; embedding surface routes to the best backend.
- **Fine-tuned models** | Registered as first-class catalog rows with capability flags; routing policies inherit.
- **Plugin ecosystem** | Marketplace tools/prompts declared as capabilities; sandboxed execution with policy scopes.
- **Multi-region deployment** | Region-aware selector + Provider Registry region tags + workspace residency policy.
- **Enterprise AI governance** | Policy-as-data (safety class, PII rules, retention, region, budget) enforced at the pipeline, auditable in `execution_audit_logs`.

---

**End of Blueprint** | This document is the single source of architectural truth for the Prompt Execution Engine. Contracts in §3-§10, database shapes in §12, and folder layout in §13 are normative; other sections are guidance backed by enforced SLOs and checklists.
