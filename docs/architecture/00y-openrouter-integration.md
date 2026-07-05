# 00y. OpenRouter Integration Architecture

Owner: Principal AI Solutions Architecture
Audience: Senior AI/Platform engineers, MLOps, SRE, Security
Status: Blueprint (implementation-ready)
Horizon: 2026 → 2030
Stack of record: Lovable (React 18 + Vite 5 + TS 5 + Tailwind v3) | Supabase (Postgres 15, GoTrue, Storage, Edge Functions on Deno) | Provider Abstraction Layer (PAL) defined in `00v-ai-provider-abstraction.md`

> This document specifies the OpenRouter Integration Layer as a first-class adapter behind the platform's Provider Abstraction Layer (PAL). OpenRouter is treated as a *meta-provider*: a unified gateway that fronts many upstream model vendors (OpenAI, Anthropic, Google, Mistral, Groq, Meta, DeepSeek, Qwen, Cohere, Moonshot, and future entrants). Business modules never call OpenRouter directly - they invoke `IProvider` on the PAL, which selects and dispatches to the OpenRouter adapter when routing rules or explicit model selection resolve to an `openrouter/*` target.

---

## 1. OpenRouter Integration Overview

### 1.1 Purpose
Provide a single, vendor-neutral adapter that unlocks hundreds of chat, vision, embedding, and tool-calling models through one authenticated endpoint while preserving the platform's provider-abstraction contract, cost governance, and audit posture.

### 1.2 Business value
- **Time-to-market**: onboard a new model family without shipping a new adapter.
- **Cost arbitrage**: route to the cheapest provider that meets task capability + SLA.
- **Vendor independence**: any single provider outage or price hike is isolated to a routing rule change, not a code change.
- **Compliance optionality**: pin data-sensitive tenants to region-compatible upstreams via OpenRouter's provider preferences.

### 1.3 Technical value
- One credential, one wire format (OpenAI-compatible Chat Completions), one billing surface.
- Native support for streaming, tool calling, structured outputs, vision, and function calling across heterogeneous providers.
- Built-in provider fallback (`route: "fallback"`, `models: [...]`) reduces custom retry logic.
- OpenRouter exposes cost + latency metadata per response, feeding the platform's own cost ledger and router telemetry.

### 1.4 Why OpenRouter (vs. per-vendor SDKs)
| Concern | Per-vendor SDKs | OpenRouter |
|---|---|---|
| New model onboarding | New adapter + auth + SDK | Routing rule + registry row |
| Credential sprawl | N keys, N rotations | 1 key (plus optional BYOK per upstream) |
| Fallback across vendors | Custom orchestration | Native `models[]` fallback |
| Wire-format drift | N request shapes | OpenAI-compatible |
| Cost visibility | N invoices, N schemas | One usage feed + per-response `usage.cost` |

OpenRouter does **not** replace native adapters (`00w-openai-integration.md`, `00x-gemini-integration.md`). Native adapters remain first-class for latency-critical or feature-bleeding-edge paths (Responses API, Gemini Live, batch APIs, cached content, prompt caching, provider-specific safety controls). OpenRouter is the pragmatic default for the long tail of models and for tenants that value breadth over depth.

### 1.5 Enterprise deployment strategy
- **Phase 0**: OpenRouter behind a feature flag, dev tenants only.
- **Phase 1**: Production for non-regulated tenants, native adapters remain default.
- **Phase 2**: Router policy promotes OpenRouter to default for models it uniquely serves.
- **Phase 3**: BYOK per tenant (OpenRouter forwarded upstream keys), regional pinning, marketplace exposure.

---

## 2. Overall Architecture

```
┌───────────────────────────────────────────────────────────────────────┐
│ Business Modules (CMS, Workflow, Chat, RAG, Agents, Marketplace)      │
│   ─ call only PAL IProvider; unaware of OpenRouter                    │
└───────────────────────────────────────────────────────────────────────┘
                                │  IProvider.chat/embed/vision/...
                                ▼
┌───────────────────────────────────────────────────────────────────────┐
│ AI Provider Abstraction Layer (00v)                                   │
│  Registry │ Router │ Circuit Breaker │ Usage Ledger │ Audit           │
└───────────────────────────────────────────────────────────────────────┘
                                │  AiRequest (canonical)
                                ▼
┌───────────────────────────────────────────────────────────────────────┐
│ OpenRouter Adapter (this document)                                    │
│  AuthMgr │ ConfigMgr │ RequestTranslator │ GatewayClient              │
│  StreamNormalizer │ ResponseTranslator │ ErrorMapper │ ModelSync      │
└───────────────────────────────────────────────────────────────────────┘
                                │  HTTPS (OpenAI-compatible)
                                ▼
                     https://openrouter.ai/api/v1
                                │
       ┌────────────┬───────────┼───────────┬────────────┐
       ▼            ▼           ▼           ▼            ▼
    OpenAI      Anthropic     Google      Mistral      Groq  ... (N)
```

Cross-cutting integration points:
- **REST APIs**: Edge Functions expose `/ai/*` endpoints; never expose OpenRouter directly.
- **Auth**: Supabase JWT verified upstream of PAL; adapter receives a trusted principal.
- **RBAC**: `has_permission('ai.model.use', model_id)` enforced by PAL before dispatch.
- **Database**: Postgres holds registries, logs, usage, cost.
- **Cache**: Redis (future) for model catalog + config snapshots; Postgres materialized views today.
- **Analytics**: `ai_request_logs` (partitioned) feed BI (module 06 / 00u).
- **Billing**: `ai_usage_records` roll up to plan meters (module 07).
- **Monitoring**: OTEL spans per request, per upstream provider.
- **Logging**: structured JSON, PII-scrubbed, retained per data-class policy.
- **Workflow engine**: consumes PAL, not this adapter.
- **Marketplace**: publishes models resolved from the OpenRouter model registry.

---

## 3. OpenRouter Adapter Architecture

The adapter is a **stateless** Edge Function module implementing `IProvider`. All state lives in Postgres/Redis.

### 3.1 Components

| Component | Responsibility |
|---|---|
| `OpenRouterAdapter` | Entry point; implements `IProvider`. Delegates to translators + client. Owns per-request span. |
| `GatewayClient` | HTTP transport. Connection reuse, timeouts, retries, idempotency keys, OTEL instrumentation. |
| `RequestTranslator` | Canonical `AiRequest` → OpenRouter Chat Completions body. Handles tools, vision parts, JSON schema, provider preferences. |
| `ResponseTranslator` | OpenRouter response (streaming or unary) → canonical `AiResponse`. Extracts `usage`, `cost`, `provider`, `model`, tool_calls. |
| `StreamNormalizer` | SSE parser producing canonical delta events (`text`, `tool_call`, `usage`, `done`, `error`). Backpressure aware. |
| `ErrorMapper` | Maps HTTP + provider error codes to canonical `AiError` taxonomy (auth, rate_limit, timeout, invalid_request, upstream_unavailable, moderation, quota, transient, permanent). |
| `ConfigManager` | Loads adapter config (base URL, timeouts, retries, default headers `HTTP-Referer`, `X-Title`) from `openrouter_configurations` + env, with per-tenant overrides. |
| `AuthManager` | Resolves API key: platform key (default) or tenant BYOK from `tenant_secrets` (envelope-encrypted, AES-256-GCM). Never logs plaintext. |
| `ModelSync` (background) | Nightly + on-demand pull of `GET /models` and `GET /models/:id/endpoints` into the model registry. |
| `RoutingHintsBuilder` | Translates canonical routing preferences (cost, latency, region, allow/deny provider list) to OpenRouter `provider` preferences and `models[]` fallback list. |
| `MetadataExtractor` | Pulls `X-Request-Id`, generation-id, provider name, upstream latency, cost from response headers/body. |

### 3.2 Statelessness & concurrency
No adapter-local mutable state. Idempotency and de-dup are handled via `Idempotency-Key` header + Postgres unique index on `(tenant_id, idempotency_key)`.

---

## 4. Supported Provider Ecosystem

OpenRouter fronts (non-exhaustive): OpenAI, Anthropic, Google (Gemini + PaLM successors), Mistral, Groq, Cohere, DeepSeek, Meta Llama, Qwen, Moonshot, xAI, Perplexity, Together, Fireworks, Nvidia NIM, plus future entrants.

### 4.1 Capability discovery
- **Source of truth**: `GET https://openrouter.ai/api/v1/models` returns per-model metadata: `context_length`, `pricing.{prompt,completion,image,request}`, `architecture.{modality,tokenizer,instruct_type}`, `top_provider`, `per_request_limits`, `supported_parameters`.
- **Persistence**: `openrouter_models` (raw snapshot) + normalized rows in the platform-wide `ai_models` (from 00v) with `provider_id = 'openrouter'` and `upstream_provider` captured separately.
- **Capability flags** derived on sync: `chat`, `vision`, `tool_call`, `json_mode`, `json_schema`, `embeddings` (if surfaced), `streaming`, `reasoning`, `long_context` (>= 200k), `image_input`, `pdf_input`.
- **Deprecation**: `ModelSync` diffs snapshots; models missing for >= 7 days are marked `deprecated_at`; router refuses new dispatches and migrates via `model_migration_map` (see §5).

---

## 5. Model Discovery & Management

### 5.1 Registry pipeline
```
ModelSync (cron 15m + on-demand)
  └─▶ GET /models  ──▶ openrouter_models (raw, jsonb)
  └─▶ GET /models/:id/endpoints (lazy, per-model) ──▶ openrouter_model_endpoints
  └─▶ Normalizer  ──▶ ai_models (canonical, PAL-visible)
  └─▶ Emit domain event `ai.model.registry.updated`
```

### 5.2 Metadata captured
`model_slug` (e.g. `anthropic/claude-3.7-sonnet`), `display_name`, `description`, `modalities[]`, `context_length`, `max_output_tokens`, `pricing_usd_per_mtok_in/out/image/request`, `supported_parameters[]`, `top_provider`, `available_regions[]`, `moderation_required`, `deprecated_at`, `first_seen_at`, `last_seen_at`.

### 5.3 Migration strategy
`model_migration_map(from_slug, to_slug, reason, activated_at)` lets the router transparently re-target deprecated models. Business modules keep referring to logical model handles (`chat.default`, `chat.long`, `vision.default`) resolved through `ai_prompts` / feature flags, never hardcoded slugs.

### 5.4 Synchronization guarantees
- Idempotent upserts keyed by `model_slug`.
- Transactional swap: normalized `ai_models` update wrapped in a single txn per sync run.
- Cache-busting via `pg_notify('ai.models.reload', payload)`; adapters listen and refresh in-memory read-through caches (TTL 5 min fallback).

---

## 6. Authentication & Configuration

### 6.1 Credentials
- **Platform key**: `OPENROUTER_API_KEY` (Supabase secret). Used by default.
- **Tenant BYOK**: stored in `tenant_secrets` (envelope-encrypted, KMS DEK+KEK), scoped `provider = 'openrouter'`. Resolved per request when `tenant.ai.byok.openrouter = true`.
- Requests may forward **upstream-BYOK** (e.g. tenant's own OpenAI key) via `X-OR-Providers` / provider preference block; keys remain in `tenant_secrets` and are injected server-side.

### 6.2 Configuration surface
`openrouter_configurations` (tenant-scoped, nullable tenant_id = global default):
- `base_url` (default `https://openrouter.ai/api/v1`)
- `default_headers` (`HTTP-Referer`, `X-Title` for OpenRouter attribution/analytics)
- `default_timeout_ms` (unary 60s, streaming 120s idle)
- `retry_policy` (`max_attempts`, `backoff_ms`, `jitter`, `retry_on[]`)
- `rate_limits` (per-tenant RPM/TPM soft caps enforced in adapter before dispatch)
- `feature_flags` (`enable_fallback`, `enable_provider_pinning`, `enable_moderation`, `enable_cost_router`)
- `region_policy` (`allowed_regions[]`, `denied_providers[]`)
- `default_model_handle` (e.g. `chat.default`)

Configs are loaded through `ConfigManager` with (tenant → workspace → global) precedence, cached 60s.

---

## 7. Intelligent Request Routing

### 7.1 End-to-end request flow

```
Client ──▶ /ai/chat (Edge Fn)
    1. AuthN (Supabase JWT)                          ─ Auth
    2. RBAC + quota + moderation pre-checks           ─ PAL
    3. Canonicalize → AiRequest                       ─ PAL
    4. Router selects (provider=openrouter, model)    ─ PAL Router
    5. OpenRouterAdapter.dispatch(AiRequest)          ─ Adapter
        5.1 ConfigManager.load(tenant)
        5.2 AuthManager.resolveKey(tenant)
        5.3 RoutingHintsBuilder.build(preferences)
        5.4 RequestTranslator.toOpenRouter(request, hints)
        5.5 GatewayClient.send(body, {stream?, idempotencyKey})
        5.6 StreamNormalizer or ResponseTranslator
        5.7 MetadataExtractor → usage, cost, provider
    6. Persist ai_request_logs + ai_usage_records     ─ PAL
    7. Emit ai.run.completed event                    ─ Event bus
    8. Return SSE / JSON to caller
```

### 7.2 Streaming
- OpenRouter emits OpenAI-compatible SSE (`data: {...}\n\n`, terminator `data: [DONE]`).
- `StreamNormalizer` parses incrementally, coalesces `choices[0].delta.content`, forwards tool_call deltas, and injects a synthetic `usage` event from the final chunk (OpenRouter includes `usage` in the terminal chunk when `stream_options.include_usage=true`).
- Backpressure: reader → transform → writer using Web Streams; abort propagates upstream via `AbortController` → HTTP close.

### 7.3 Context & prompt construction
Handled by PAL prompt service (00v §6); adapter is prompt-agnostic. Adapter only enforces provider-specific message-shape constraints (e.g. Anthropic-via-OpenRouter requires alternating user/assistant - RequestTranslator normalizes).

### 7.4 Analytics
Every dispatch writes: `tenant_id, user_id, request_id, model_slug, upstream_provider, tokens_in, tokens_out, cost_usd, latency_ms, status, error_code?`.

---

## 8. Model Selection Strategy

Router (in PAL, informed by adapter-supplied metadata) resolves in this order:

1. **Explicit** - caller passes `model: "openrouter/anthropic/claude-3.7-sonnet"`.
2. **Handle resolution** - `chat.long` → policy row → concrete slug.
3. **Policy-driven auto-selection**:
   - **Task-based**: task tag (`code`, `translate`, `vision`, `summarize`) → candidate set from `ai_task_model_policy`.
   - **Capability filter**: required capabilities (`tool_call`, `json_schema`, `vision`, `>=200k ctx`) intersected with candidate set.
   - **Cost score**: `(prompt_price * est_tokens_in) + (completion_price * est_tokens_out)`.
   - **Latency score**: EWMA of observed p50 from `ai_request_logs`.
   - **Composite score**: `w_cost*cost + w_latency*latency + w_quality*quality_rating`, weights per tenant policy.
4. **Fallback list**: top-K candidates dispatched via OpenRouter `models: [primary, ...fallbacks]` + `route: "fallback"`.
5. **Enterprise pins**: `provider.allow[]` / `provider.deny[]` per tenant/region (e.g. deny all US-only providers for EU tenants).

Selection decisions are logged (`ai_routing_decisions`) for auditability and offline evaluation.

---

## 9. Response Processing

`ResponseTranslator` produces canonical `AiResponse`:

- `id`, `created_at`, `model_slug`, `upstream_provider` (from OpenRouter `provider` field or `X-OR-Provider` header).
- `choices[]`: `{ index, finish_reason, message: { role, content, tool_calls[] } }`.
- **Structured outputs**: when `response_format: { type: "json_schema", json_schema: {...} }` is requested, translator validates output against the schema; on validation failure it raises `AiError.invalid_response` (retryable once with `strict` reminder).
- **JSON mode**: `response_format: { type: "json_object" }` for models that only support the looser mode.
- **Tool/function calls**: normalized to `tool_calls[] = [{ id, name, arguments: object }]` with `arguments` parsed and re-validated against the tool's Zod schema.
- **Vision**: input image parts translated to OpenAI-compat `image_url` blocks (data URL for <5MB, signed Supabase Storage URL otherwise); output remains text/tool_call.
- **Embeddings**: OpenRouter surfaces select embedding models via `/embeddings` (OpenAI-compat); translator normalizes `data[].embedding` to `Float32Array`-friendly arrays.
- **Usage**: `{ prompt_tokens, completion_tokens, total_tokens, reasoning_tokens?, cost_usd }` from response body (`usage` + `usage.cost`) or terminal SSE chunk.
- **Metadata**: request id, generation id, upstream latency, cache hit flag (when OpenRouter caches).

---

## 10. Error Handling

Canonical error taxonomy (from 00v) mapped by `ErrorMapper`:

| HTTP / Body | Canonical | Retryable | Notes |
|---|---|---|---|
| 401 / `invalid_api_key` | `auth` | no | Rotate/reload key; alert. |
| 402 / `insufficient_credits` | `quota` | no | Surface billing UI. |
| 403 / moderation | `moderation` | no | Do not retry; return safe copy. |
| 404 / `model_not_found` | `invalid_request` | no | Trigger `ModelSync`, mark deprecated. |
| 408 / network timeout | `timeout` | yes | Exponential backoff + jitter. |
| 409 / idempotency conflict | `permanent` | no | Return prior result. |
| 429 rate limit | `rate_limit` | yes | Respect `Retry-After`; token-bucket local shed. |
| 5xx / `upstream_error` | `upstream_unavailable` | yes | Try next in `models[]`; open circuit after N. |
| SSE mid-stream disconnect | `stream_interrupted` | yes (idempotent replay) | Persist partial in `ai_runs.output.partial`. |
| JSON schema validation | `invalid_response` | once | Retry with reinforced schema prompt. |
| Unknown | `unknown` | no | Alert; capture raw payload (PII-scrubbed). |

Circuit breaker keyed by `(openrouter, upstream_provider, model_slug)`; half-open probes every 30s.

---

## 11. REST API Architecture

All endpoints live under `/ai/*` on Supabase Edge Functions. OpenRouter is never exposed - all traffic goes through PAL, which may dispatch to this adapter.

| Method | Path | Purpose | Auth |
|---|---|---|---|
| POST | `/ai/chat` | Chat / vision / tool calls. `stream=true` returns SSE. | JWT + `ai.chat.use` |
| POST | `/ai/completions` | Legacy text completion passthrough. | JWT |
| POST | `/ai/embeddings` | Embedding vectors. | JWT + `ai.embed.use` |
| GET | `/ai/models` | List platform-visible models (registry projection). | JWT |
| GET | `/ai/providers` | List upstream providers OpenRouter can reach. | JWT |
| GET | `/ai/models/:slug/capabilities` | Capability matrix + limits. | JWT |
| GET | `/ai/health/openrouter` | Adapter + upstream reachability probe. | Admin |
| GET | `/ai/usage` | Aggregated usage & cost for caller/tenant. | JWT |
| GET/PATCH | `/ai/config/openrouter` | Read/update tenant adapter config. | Admin |
| POST | `/ai/test/openrouter` | Diagnostic dry-run (echoes translated request without dispatching upstream). | Admin |

Contract: OpenAPI 3.1 spec generated from Zod schemas; versioned `/v1/*`. Streaming responses use `text/event-stream`; errors mid-stream emitted as `event: error\ndata: {...}\n\n`.

---

## 12. Database Design

All tables in `public` schema, RLS enabled, GRANTs explicit per platform rules.

```sql
-- Adapter configuration (per-tenant + global)
openrouter_configurations(
  id uuid pk, tenant_id uuid null, base_url text, default_headers jsonb,
  timeout_ms int, retry_policy jsonb, rate_limits jsonb, feature_flags jsonb,
  region_policy jsonb, default_model_handle text,
  created_at timestamptz, updated_at timestamptz, updated_by uuid
);

-- Raw + normalized model catalog
openrouter_models(
  model_slug text pk, raw jsonb, first_seen_at timestamptz,
  last_seen_at timestamptz, deprecated_at timestamptz null, snapshot_hash text
);
openrouter_model_endpoints(
  model_slug text, upstream_provider text, region text,
  pricing jsonb, context_length int, supported_parameters text[],
  last_seen_at timestamptz, primary key(model_slug, upstream_provider, region)
);
model_migration_map(
  from_slug text pk, to_slug text not null, reason text, activated_at timestamptz
);

-- Request/response telemetry (monthly partitioned)
ai_request_logs(
  id uuid pk, tenant_id uuid, user_id uuid, request_id text unique,
  provider_id text default 'openrouter', model_slug text, upstream_provider text,
  status text, http_status int, error_code text null, latency_ms int,
  tokens_in int, tokens_out int, reasoning_tokens int, cost_usd numeric(12,6),
  streamed bool, tool_calls int, created_at timestamptz
) partition by range(created_at);

-- Cost accounting (rolled up nightly to ai_usage_records)
ai_usage_records(
  id uuid pk, tenant_id uuid, user_id uuid, period date,
  provider_id text, model_slug text, tokens_in bigint, tokens_out bigint,
  requests bigint, cost_usd numeric(14,6)
);

-- Audit
ai_run_audit(
  id uuid pk, request_id text, actor_id uuid, action text,
  before jsonb, after jsonb, created_at timestamptz
);

-- Routing decisions for offline evaluation
ai_routing_decisions(
  id uuid pk, request_id text, task text, candidates jsonb,
  selected_slug text, scores jsonb, policy_version int, created_at timestamptz
);

-- Health probes
openrouter_health_checks(
  id uuid pk, upstream_provider text, model_slug text,
  ok bool, latency_ms int, error text null, checked_at timestamptz
);
```

RLS: tenant-scoped SELECT for `ai_request_logs`, `ai_usage_records` (via `tenant_id`); `openrouter_configurations` admin-write. Model registry SELECT open to `authenticated`.

---

## 13. Folder Structure

```
supabase/functions/
  ai/
    chat/index.ts                # /ai/chat entry
    embeddings/index.ts
    models/index.ts
    health/openrouter/index.ts
  _shared/
    ai/
      pal/                       # Provider Abstraction Layer (00v)
        IProvider.ts
        registry.ts
        router.ts
        circuit-breaker.ts
        usage-ledger.ts
      providers/
        openrouter/
          index.ts                       # OpenRouterAdapter (IProvider impl)
          gateway/
            client.ts                    # GatewayClient (HTTP transport)
            stream-normalizer.ts
            headers.ts
          adapters/
            request-translator.ts
            response-translator.ts
            routing-hints-builder.ts
            metadata-extractor.ts
          services/
            model-sync.ts                # nightly + on-demand catalog sync
            health-probe.ts
            cost-calculator.ts
          models/
            openrouter-types.ts          # wire types (zod)
            canonical-mapping.ts
          routing/
            policy-loader.ts
            scoring.ts
          requests/
            build-body.ts
            tool-normalizer.ts
            vision-parts.ts
          responses/
            parse-usage.ts
            parse-tool-calls.ts
            schema-validator.ts
          validators/
            request.zod.ts
            response.zod.ts
          controllers/                   # thin HTTP glue (used by /ai/* fns)
            chat.controller.ts
            models.controller.ts
          middleware/
            auth-key-resolver.ts         # AuthManager
            rate-limiter.ts
            idempotency.ts
            audit-logger.ts
          config/
            config-manager.ts
            defaults.ts
          events/
            emit-run-completed.ts
            emit-model-registry-updated.ts
          errors/
            error-mapper.ts
            error-codes.ts
          tests/
            unit/
            integration/
            contract/                    # OpenRouter contract tests (recorded)
            mocks/openrouter-fixtures.ts
          shared/
            logger.ts
            otel.ts
            constants.ts
docs/architecture/00y-openrouter-integration.md
```

Purpose per directory: `gateway/` owns transport; `adapters/` owns wire↔canonical translation; `services/` owns background + cross-cutting behaviors; `routing/` owns selection scoring; `middleware/` owns pre/post request concerns; `config/` centralizes env + DB config; `events/` isolates outbound domain events; `tests/` mirrors the code tree.

---

## 14. Security

- **Secrets**: `OPENROUTER_API_KEY` and tenant BYOK live in Supabase secrets / `tenant_secrets` (envelope-encrypted, AES-256-GCM, KEK in KMS). Zero plaintext in logs, traces, error payloads, or client responses.
- **Key rotation**: `AuthManager` supports N-1 key overlap; rotate via admin API + audit event.
- **RBAC**: `ai.chat.use`, `ai.embed.use`, `ai.model.use:{slug}`, `ai.admin.config` enforced pre-dispatch.
- **Input validation**: Zod schemas on all inbound payloads; hard limits on `messages` count, per-message length, total tokens (pre-tokenized estimate), image count/size.
- **Prompt sanitization**: strip zero-width chars, normalize Unicode (NFC), enforce role invariants, redact obvious secrets (regex for common key formats) before dispatch and before log persistence.
- **Data privacy**: PII classification tags on prompts; classified prompts are pinned to region-compatible upstreams via provider preferences and never sent to models flagged `training=true` (OpenRouter exposes `X-OR-Providers` with `data_collection: 'deny'`).
- **Audit logs**: `ai_run_audit` records every config change, key rotation, moderation block, and admin override.
- **OWASP**: TLS 1.3 only, HSTS on Edge routes, strict CORS allowlist, CSRF N/A (bearer tokens), rate limits per user + per tenant, IP allowlist support for enterprise.
- **Moderation**: optional pre-flight against a lightweight moderation model (via same adapter) when `enable_moderation=true`; blocked content never reaches upstream.

---

## 15. Performance

- **Connection pooling**: Deno `fetch` + `keep-alive`; reuse a singleton `undici`-style client where the runtime supports it.
- **Streaming**: zero-copy passthrough (ReadableStream tee), no full-buffer materialization.
- **Response caching**: for deterministic prompts (`temperature=0` + `seed`), cache by SHA-256(request-canonical) in Redis (future) with tenant scope + TTL; opt-in via request flag `cacheable=true`.
- **Config caching**: `ConfigManager` in-memory LRU (60s TTL) + `pg_notify` invalidation.
- **Model registry cache**: in-process read-through, 5-min TTL, invalidated on `ai.models.reload`.
- **Request compression**: `Accept-Encoding: gzip, br` upstream; client responses compressed by Edge.
- **Retry optimization**: only retry idempotent verbs and canonical `retryable=true`; exponential backoff with full jitter, capped at 3 attempts.
- **Timeout management**: unary 60s hard cap, streaming 120s idle timeout with heartbeat frames.
- **Parallelism**: embeddings batched (up to 96 inputs per call); chat requests never batched (isolation, RBAC, cost).

Performance targets: p50 TTFB streaming < 700ms, p95 < 1800ms (upstream-dependent); adapter overhead < 25ms p95.

---

## 16. Monitoring

Metrics (OTEL, prom-compatible):

- `openrouter.request.count{model, upstream, status}`
- `openrouter.request.latency_ms{model, upstream}` histogram
- `openrouter.stream.ttfb_ms{model, upstream}` histogram
- `openrouter.tokens{direction, model}` counter
- `openrouter.cost_usd{model, upstream, tenant}` counter
- `openrouter.error.count{code, upstream}`
- `openrouter.circuit_breaker.state{upstream, model}` gauge
- `openrouter.model_sync.last_success_ts` gauge

Alerts:
- Error rate > 5% over 5m per model → page on-call.
- Cost per tenant per day > budget * 0.8 → notify tenant admin.
- Model sync failure > 2 consecutive runs → page.
- Circuit open > 10m for any model → alert.

Dashboards: adapter-wide health, per-upstream-provider comparison, per-tenant cost + volume, top-N slow models.

---

## 17. Logging & Auditing

Structured JSON logs, one event per request, minimum fields:
`ts, level, request_id, tenant_id, user_id, provider_id, model_slug, upstream_provider, status, latency_ms, tokens_in, tokens_out, cost_usd, error_code?, stream, tool_call_count`.

Log classes:
- **Gateway logs**: request lifecycle at INFO.
- **Request/response logs**: full canonical bodies at DEBUG only, PII-scrubbed, TTL 7d.
- **Provider logs**: upstream selection + fallback chain.
- **Error logs**: WARN/ERROR with mapped code + raw upstream payload hash (not payload).
- **Usage logs**: append-only `ai_request_logs`, 90d hot, archived to cold storage.
- **Security logs**: auth failures, key rotations, RBAC denies, moderation blocks (`ai_run_audit`).
- **Audit logs**: config changes with before/after diffs and actor.

Retention aligned with tenant data-class policy; EU tenants pinned to EU log stores.

---

## 18. Cost Management

- **Per-response cost** captured from OpenRouter `usage.cost` (USD) - authoritative billing source; fallback: compute from `pricing * tokens` using registry.
- **Aggregates**: nightly job rolls `ai_request_logs` → `ai_usage_records` per (tenant, user, model, day).
- **Views**: `v_ai_cost_daily`, `v_ai_cost_monthly`, `v_ai_cost_by_team`, `v_ai_cost_by_model`.
- **Budgets**: `ai_budgets(tenant_id, period, limit_usd, soft_threshold_pct, hard_threshold_pct)`. Hard threshold rejects new dispatches; soft threshold alerts.
- **Alerts**: 50/80/100% consumption notifications via module 08 (Notifications).
- **Forecasting**: linear + 7-day moving avg on `v_ai_cost_daily`; surfaced to admin dashboards.
- **Chargeback**: per-team + per-user attribution via `team_id` on `ai_request_logs`.

---

## 19. Testing Strategy

- **Unit**: translators, error mapper, routing hints builder, cost calculator (100% branch on translators).
- **Contract tests**: recorded OpenRouter fixtures (via pact-style JSON) replayed against `GatewayClient` with a mock server. Refreshed weekly.
- **Integration**: live tests against OpenRouter dev key using cheap models (`meta-llama/llama-3.2-3b-instruct` or similar), gated by env flag; run in nightly pipeline.
- **Mock OpenRouter**: `msw`-style handlers for streaming + tool_calls + errors used in CI.
- **Routing tests**: golden decisions for representative tenant policies; regression on scoring changes.
- **Performance tests**: k6 scripts covering unary + streaming, 100 → 1000 concurrent; assert adapter overhead SLO.
- **Security tests**: fuzz on request validators, ZAP scan on `/ai/*`, secret-in-log linter in CI.
- **Regression**: snapshot-test canonical responses across schema versions.

---

## 20. Scalability

- **Stateless adapters** scale horizontally with Edge Function concurrency.
- **DB partitioning** on `ai_request_logs` by month; TTL/archive to Storage after 90d.
- **Rate limiting**: distributed token bucket in Redis (future), Postgres advisory-lock fallback today.
- **Multi-region**: adapter deployed per Supabase region; region-aware routing pins tenant traffic; model registry replicated read-only.
- **Marketplace scaling**: registry projections indexed on `capabilities` + `pricing` for sub-100ms lookups even at 10k models.
- **Microservice migration path**: adapter is a self-contained module; extraction to a dedicated service is a config change (base URL of an internal adapter service) without callers noticing.
- **Millions of requests/day**: bottleneck moves to upstream providers; adapter overhead remains flat.

---

## 21. Common Anti-Patterns

| Anti-pattern | Why it hurts | Correct approach |
|---|---|---|
| Hardcoded model slugs in business code | Breaks on deprecation, blocks A/B tests | Use logical handles resolved via `ai_prompts` / policy |
| Ignoring `usage.cost` from OpenRouter | Cost drift vs. invoice | Persist per-response cost; reconcile monthly |
| No routing strategy | Single-model lock-in, brittle | Policy-driven router + fallback list |
| Weak fallback (single retry, same model) | Vendor outage = outage | OpenRouter `models[]` + adapter-level circuit breaker |
| Poor cost management | Budget overruns | Budgets, alerts, hard cutoffs, per-tenant chargeback |
| Bypassing PAL to call OpenRouter directly | Loses audit, RBAC, quota, caching | All calls via `IProvider` |
| Weak error handling (blanket 500) | Non-actionable | Canonical taxonomy + retryable flag |
| No monitoring | Silent regressions | OTEL metrics + alerts (§16) |
| Logging raw prompts/completions in prod | PII + compliance breach | DEBUG-only + PII scrub + short TTL |
| Storing plaintext keys | Compromise = catastrophic | Envelope encryption + KMS + rotation |

---

## 22. Enterprise Best Practices

- **Architecture**: strict PAL boundary; adapter has zero business logic; canonical schema is the contract.
- **Security**: envelope-encrypted secrets, short-lived KEK, per-tenant BYOK, zero-trust between modules.
- **Performance**: stream by default, cache deterministically, pool connections, cap concurrency per tenant.
- **Scalability**: stateless adapters + partitioned telemetry + regional deployment.
- **Maintainability**: small pure translators, contract tests against recorded fixtures, one canonical error taxonomy.
- **Developer experience**: OpenAPI + Zod-generated SDK for `/ai/*`; local `msw` mock; `test/openrouter` dry-run endpoint.
- **Operational excellence**: runbooks per alert, chaos drills (kill upstream), quarterly key rotation.
- **Cost optimization**: cost-aware router, budgets, cached deterministic prompts, prefer streaming.
- **Vendor independence**: OpenRouter is a *swappable* meta-provider; native adapters remain available; migration = registry + routing policy change.

---

## 23. Implementation Roadmap

### Phase 1 - Foundation (weeks 1-2)
- Objectives: land adapter skeleton + config + auth.
- Deliverables: `OpenRouterAdapter`, `GatewayClient`, `ConfigManager`, `AuthManager`, `openrouter_configurations` table + migration + RLS/GRANTs, `OPENROUTER_API_KEY` secret via `add_secret`.
- Dependencies: PAL v1 (00v phase 1).
- Priority: P0. Complexity: M.
- Validation: unit tests for config precedence + key resolution; adapter passes PAL contract suite for `chat` (non-streaming).

### Phase 2 - Chat + Streaming GA (weeks 3-4)
- Deliverables: `RequestTranslator`, `ResponseTranslator`, `StreamNormalizer`, `ErrorMapper`, `/ai/chat` endpoint, SSE passthrough, `ai_request_logs` (partitioned).
- Priority: P0. Complexity: M.
- Validation: contract tests green; p95 TTFB < 1800ms on `meta-llama/llama-3.2-3b-instruct`; error taxonomy 100% mapped.

### Phase 3 - Model Registry & Sync (week 5)
- Deliverables: `ModelSync` cron, `openrouter_models`, `openrouter_model_endpoints`, normalization into `ai_models`, `/ai/models` + `/ai/providers` endpoints, `model_migration_map`.
- Priority: P0. Complexity: M.
- Validation: registry converges within 2 sync cycles; deprecation flow verified with a synthetic slug.

### Phase 4 - Routing, Fallback & Cost (weeks 6-7)
- Deliverables: `RoutingHintsBuilder`, PAL router integration (task/cost/latency scoring), `ai_routing_decisions`, per-response cost persistence, `ai_usage_records` rollup, budgets + alerts.
- Priority: P0. Complexity: L.
- Validation: injected upstream failure triggers fallback within one hop; cost per response matches OpenRouter invoice within 1%.

### Phase 5 - Tools, Vision, Structured Output (weeks 8-9)
- Deliverables: tool_call normalization, JSON schema validation with strict retry, vision parts (image_url, data URL, Storage URL), embeddings endpoint.
- Priority: P1. Complexity: M.
- Validation: cross-provider tool_call roundtrip (OpenAI + Anthropic via OpenRouter); vision + tool_call combined test.

### Phase 6 - Governance & BYOK (weeks 10-11)
- Deliverables: tenant BYOK, envelope-encrypted `tenant_secrets`, provider allow/deny, region policy, moderation pre-flight, `ai_run_audit`.
- Priority: P1. Complexity: L.
- Validation: EU tenant traffic never routes to denied region; BYOK rotation with zero downtime.

### Phase 7 - Observability & Ops (week 12)
- Deliverables: OTEL metrics, dashboards, alerts, health probes, runbooks.
- Priority: P0. Complexity: M.
- Validation: chaos drill (kill upstream provider) auto-recovers < 30s.

### Phase 8 - Advanced (weeks 13-16)
- Deliverables: deterministic-prompt cache (Redis), agents integration hooks, RAG embeddings pipeline, MCP server exposure of adapter, multi-region deployment.
- Priority: P2. Complexity: L.
- Validation: cache hit rate > 20% on deterministic workloads; multi-region failover test passes.

---

## 24. Future Readiness

- **New providers**: additions surface automatically via `ModelSync`; policy files opt models into routing.
- **New model families**: canonical mapping table extended; no business-code change.
- **AI Agents**: adapter already returns normalized tool_calls; agent runner (00v) composes multi-step loops on top.
- **MCP servers**: expose adapter capabilities as MCP tools; adapter unchanged.
- **RAG**: embeddings path + vector DB (pgvector today, dedicated store later) consume adapter through PAL.
- **Fine-tuned models**: OpenRouter exposes hosted FT models; registry captures ownership; RBAC restricts to owning tenant.
- **Enterprise governance**: budgets, allow/deny, region pinning, audit, DLP hooks all in place.
- **Multi-tenancy**: every table tenant-scoped with RLS; per-tenant config, keys, budgets.
- **Multi-region**: regional adapters + registry replicas; router honors residency policy.
- **Advanced routing**: policy engine (rules → scoring → ML-ranker) extends `ai_routing_decisions` without adapter changes.

---

### Appendix A - Canonical adapter contract (informative)

Adapter implements exactly the PAL `IProvider` (see 00v §4). No custom methods are exposed to callers. All OpenRouter-specific concerns (provider preferences, fallback lists, HTTP-Referer attribution) are internal to the adapter and driven by canonical inputs + tenant config.

### Appendix B - Configuration precedence

`request override → tenant config → workspace config → global default → hard-coded safe default`. Overrides are audit-logged; hard-coded defaults never carry secrets.

### Appendix C - Data classification & routing

| Class | Allowed upstreams | Notes |
|---|---|---|
| Public | Any | Cost-optimized routing |
| Internal | Any with `data_collection: deny` | Enforced via provider prefs |
| Confidential | Approved list per tenant | Region-pinned, moderation on |
| Restricted | Native adapters only (not OpenRouter) | Bypass PAL routing to native |

---

*End of blueprint. Implementation may proceed against this document without additional architectural clarification.*
