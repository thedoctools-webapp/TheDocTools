# OpenAI Integration Architecture Blueprint

> Status: Architecture Specification | Audience: Senior Engineering | Horizon: 2026 - 2030
> Companion to: `00v-ai-provider-abstraction.md`, `00r-ai-model-selection.md`

OpenAI is integrated **exclusively as one adapter behind the AI Provider Abstraction Layer (PAL)**. Business modules (CMS, Forms, Workflow, Chat, Search) never import the OpenAI SDK directly. This document specifies the OpenAI-specific adapter, its contracts, storage, security, and operational surface.

---

## 1. OpenAI Integration Overview

**Purpose.** Provide a first-class, hardened adapter that exposes every OpenAI capability (Chat, Responses, Vision, Images, Embeddings, Audio, Batch, Realtime, Assistants/Agents, MCP) to the platform through the canonical `IProvider` interface defined in `00v`.

**Business value.** Fastest access to frontier model quality; predictable per-tenant cost tracking; ability to swap OpenAI in/out per tenant, per feature, per region without touching product code.

**Technical value.** Single choke point for auth, retries, streaming normalization, error taxonomy, cost accounting, PII redaction, and audit. Eliminates duplicated SDK usage across modules. Encapsulates OpenAI API drift (Chat Completions -> Responses API -> future) behind stable internal contracts.

**Why abstraction.** Vendor independence, blast-radius containment on OpenAI incidents, negotiation leverage, and regulatory portability (EU AI Act, data residency, BYOK for enterprise tenants).

**Deployment strategy.** Platform-owned OpenAI org key by default; per-tenant BYOK for enterprise; multi-region routing (US, EU, APAC) with residency pinning; Supabase Edge Functions as the primary runtime, with a migration path to dedicated workers on Kubernetes when sustained QPS or long-running jobs (Batch, Assistants) require it.

---

## 2. Overall Architecture

```text
+-----------------------------------------------------------+
| Business Modules (CMS, Chat, Forms, Workflow, Search)     |
+------------------------+----------------------------------+
                         v
+-----------------------------------------------------------+
| AI Provider Abstraction Layer (00v)                       |
|  Router | Registry | Policy | Cost | Audit | Streaming    |
+------------------------+----------------------------------+
                         v
+-----------------------------------------------------------+
| OpenAI Adapter (this document)                            |
|  Auth | Config | Translator | Executor | Error Mapper     |
+------------------------+----------------------------------+
                         v
+-----------------------------------------------------------+
| OpenAI Platform APIs (Responses, Chat, Images, Audio, ...)|
+-----------------------------------------------------------+

Cross-cutting: Supabase Auth+RBAC, Postgres (config, logs, usage),
Redis (rate limits, idempotency, streaming fan-out), Analytics
Pipeline (00u), Billing, Monitoring/OTel, Workflow Engine,
Marketplace (future).
```

The adapter is a **library + Edge Function surface**, never a public API. All external traffic hits PAL endpoints; PAL selects the adapter.

---

## 3. OpenAI Adapter Architecture

| Component | Responsibility |
|---|---|
| `OpenAIAdapter` | Implements `IProvider`. Facade over sub-components. Stateless per request. |
| `AuthManager` | Resolves API key (platform vs BYOK), org/project headers, key rotation, envelope-decrypted secrets from `tenant_secrets`. |
| `ConfigManager` | Loads model catalog, timeouts, retry policy, feature flags per tenant/env. |
| `RequestTranslator` | Canonical `AiRequest` -> OpenAI wire format (Responses API primary, Chat Completions fallback). Handles tools, JSON schema, vision parts, audio parts. |
| `Executor` | HTTP client, connection pool, retries (exponential + jitter), circuit breaker, idempotency keys, streaming (SSE). |
| `ResponseTranslator` | OpenAI response -> canonical `AiResponse`. Normalizes usage, finish reasons, tool calls, structured output. |
| `StreamNormalizer` | Converts OpenAI SSE deltas into PAL's canonical stream events (`token`, `tool_call`, `reasoning`, `usage`, `done`, `error`). |
| `ErrorMapper` | Maps OpenAI errors + HTTP codes to canonical `AiError` taxonomy. |
| `UsageExtractor` | Extracts prompt/completion/reasoning/cached token counts; emits `ai_usage_records`. |
| `Sanitizer` | Prompt redaction hooks (PII, secrets) before egress. |

Adapter is **pure**: no direct DB writes for business logic; emits events consumed by PAL cross-cutting services.

---

## 4. Supported OpenAI Capabilities

Canonical task type (from `00v`) -> OpenAI surface:

| Capability | OpenAI Surface | Canonical Task |
|---|---|---|
| Chat / Text / Reasoning | Responses API (primary), Chat Completions (fallback) | `chat`, `text.generate` |
| Structured Output | Responses `text.format=json_schema` (strict) | `structured.generate` |
| Function / Tool Calling | Responses `tools[]`, parallel tool calls | `chat` with `tools` |
| Vision | Responses `input_image` parts | `vision.analyze` |
| Image Generation / Edit | Images API (`gpt-image-*`) | `image.generate`, `image.edit` |
| Embeddings | Embeddings API | `embedding.create` |
| Speech-to-Text | Audio Transcriptions | `audio.transcribe` |
| Text-to-Speech | Audio Speech | `audio.synthesize` |
| Streaming | SSE across Responses, Chat, Audio | any + `stream=true` |
| Batch | Batch API (24h window) | `batch.submit`, `batch.poll` |
| Agents / MCP | Responses API tools + MCP servers | `agent.run` |
| Realtime (future) | Realtime API (WebRTC/WebSocket) | `realtime.session` |

Each maps 1:1 through `RequestTranslator`; unsupported permutations return `AiError.CAPABILITY_UNSUPPORTED` before any HTTP call.

---

## 5. Model Management

- **Catalog table** `ai_models` (from `00v`) rows tagged `provider='openai'`, plus `openai_model_catalog` for OpenAI-specific fields: `family`, `snapshot_id`, `context_window`, `max_output_tokens`, `modalities[]`, `supports_tools`, `supports_json_schema`, `supports_reasoning`, `deprecation_date`, `replacement_model_id`, `region_availability[]`.
- **Discovery.** Daily job calls `GET /v1/models`, diffs against catalog, opens a change ticket; catalog is source of truth (models are never auto-enabled).
- **Versioning.** Store both alias (`gpt-4.1`) and snapshot (`gpt-4.1-2025-04-14`). Production traffic pins snapshots; aliases only for dev.
- **Deprecation.** `deprecation_date` drives a warning window (60 days), then hard redirect via `replacement_model_id` with per-tenant opt-out.
- **Migration.** Model swaps go through the Model Selection Engine (`00r`) shadow/AB harness before promotion.

---

## 6. Authentication & Configuration

- **Keys.** Platform key in Supabase Vault (envelope encryption). BYOK stored in `tenant_secrets` (AES-256-GCM, per-tenant DEK, KEK in KMS). Never in `.env` at rest, never client-visible.
- **Headers.** `Authorization`, `OpenAI-Organization`, `OpenAI-Project`, `OpenAI-Beta` (when required), `Idempotency-Key`.
- **Rotation.** Dual-key window: both `active` and `next` keys accepted for 24h; rotation job promotes `next` after health probe passes.
- **Config surface.** `openai_configurations` per tenant/env: timeouts (connect 5s, read 60s default, 600s stream), retry policy (max 3, base 500ms, jitter), rate limits (RPM/TPM ceilings), feature flags (`enable_batch`, `enable_realtime`, `enable_mcp`, `enable_byok`).
- **Precedence.** Request override -> tenant config -> environment default -> platform default. Resolved config is logged with each request for reproducibility.

---

## 7. Request Processing Pipeline

```text
1. PAL receives canonical AiRequest (validated Zod schema).
2. Policy check: RBAC, feature flag, budget, PII policy.
3. Router selects provider=openai + model_id.
4. Adapter.AuthManager resolves key (BYOK or platform).
5. Sanitizer redacts prompt (configurable rules).
6. RequestTranslator builds OpenAI payload (Responses API).
7. Executor:
     - inject Idempotency-Key (hash of tenant+run_id+attempt)
     - open pooled HTTPS connection
     - stream or unary call
     - retries on 408/409/429/5xx with jitter
     - circuit breaker per (model, region)
8. StreamNormalizer emits canonical events -> PAL SSE.
9. ResponseTranslator produces AiResponse.
10. UsageExtractor writes ai_usage_records + emits `ai.run.completed`.
11. Audit + Analytics events fan out (00u).
```

Every stage is instrumented with OpenTelemetry spans (`ai.openai.translate`, `ai.openai.http`, `ai.openai.stream`).

---

## 8. Response Processing

- **Unary.** Canonical `AiResponse { id, model, output[], tool_calls[], usage, finish_reason, raw_provider_meta }`.
- **Streaming.** Normalized event stream: `start`, `delta.text`, `delta.reasoning`, `delta.tool_call`, `delta.image`, `delta.audio`, `usage`, `done`, `error`. Backpressure via async iterators; heartbeat every 15s.
- **Structured output.** JSON schema strict mode; on parse failure -> one repair attempt with system-prefixed corrector, then `AiError.SCHEMA_VIOLATION`.
- **Tool calls.** Adapter never executes tools; returns tool-call intents to PAL Agent Runner (see `00v` s.14).
- **Images.** Returns URL or base64 per request; large binaries streamed to Supabase Storage; response holds signed URL.
- **Embeddings.** Batched (up to 2048 inputs); dimensions negotiated per model.
- **Audio.** Streaming TTS as chunked audio; STT supports verbose_json with word timestamps.
- **Metadata.** Always propagates `x-request-id`, `openai-processing-ms`, rate-limit headers into logs.

---

## 9. Error Handling

Canonical `AiError.code` mapping:

| OpenAI | Canonical | Retry |
|---|---|---|
| 401 invalid_api_key | `AUTH_INVALID` | no |
| 403 permission | `AUTH_FORBIDDEN` | no |
| 404 model_not_found | `MODEL_UNAVAILABLE` | no |
| 400 invalid_request | `REQUEST_INVALID` | no |
| 400 content_policy | `POLICY_VIOLATION` | no |
| 429 rate_limit | `RATE_LIMITED` | yes (backoff) |
| 429 insufficient_quota | `QUOTA_EXCEEDED` | no |
| 408 / read timeout | `TIMEOUT` | yes |
| 500/502/503/504 | `PROVIDER_UNAVAILABLE` | yes |
| stream aborted | `STREAM_INTERRUPTED` | yes (resume if idempotent) |
| schema parse fail | `SCHEMA_VIOLATION` | one repair |

Circuit breaker opens after 50% error rate over 20 requests in 60s per (model, region); half-open probes every 30s.

---

## 10. REST API Architecture

All exposed via PAL, versioned `/api/v1/ai/*`. OpenAI adapter is invoked internally.

- `POST /ai/chat` (stream|unary)
- `POST /ai/text` (structured optional)
- `POST /ai/vision`
- `POST /ai/embeddings`
- `POST /ai/images` / `POST /ai/images/edit`
- `POST /ai/audio/tts` / `POST /ai/audio/stt`
- `POST /ai/agents/run`, `GET /ai/agents/runs/{id}`
- `POST /ai/batch`, `GET /ai/batch/{id}`
- `GET  /ai/health/openai`
- `GET  /ai/usage?tenant=&from=&to=`
- `GET  /ai/config` / `PATCH /ai/config`
- `POST /ai/test` (dry-run translator, no egress)

All endpoints: idempotency key header, tenant-scoped RBAC, standard error envelope.

---

## 11. Database Design

```text
openai_configurations(id, tenant_id, env, api_key_ref, org_id, project_id,
  timeouts jsonb, retries jsonb, rate_limits jsonb, feature_flags jsonb,
  created_at, updated_at)

openai_model_catalog(model_id PK, family, snapshot_id, modalities text[],
  context_window int, max_output_tokens int, supports_tools bool,
  supports_json_schema bool, supports_reasoning bool,
  price_input_per_mtok numeric, price_output_per_mtok numeric,
  price_cached_input_per_mtok numeric, region_availability text[],
  deprecation_date date, replacement_model_id text, status text)

ai_request_logs(id, tenant_id, user_id, run_id, provider='openai',
  model_id, endpoint, region, request_hash, prompt_tokens, completion_tokens,
  reasoning_tokens, cached_tokens, latency_ms, ttft_ms, status,
  error_code, created_at)  -- partitioned monthly

ai_response_metadata(request_id FK, openai_request_id, finish_reason,
  tool_calls_count, output_bytes, safety_flags jsonb)

ai_usage_records(id, tenant_id, model_id, tokens_in, tokens_out,
  cached_in, cost_usd, currency, period_day, created_at)

ai_error_logs(id, request_id, code, message, retryable bool,
  attempt int, upstream_headers jsonb, created_at)

ai_health_probes(id, provider, region, model_id, status, latency_ms,
  checked_at)

ai_audit_records(id, tenant_id, actor_id, action, target, diff jsonb,
  created_at)

openai_batch_jobs(id, tenant_id, openai_batch_id, endpoint, status,
  input_file_id, output_file_id, error_file_id, submitted_at,
  completed_at, request_count, cost_usd)
```

All tables carry `tenant_id` + RLS. `GRANT` blocks per repo convention. Logs partitioned monthly; retention policy tiered (hot 30d, warm 180d in cold storage, archival to object storage).

---

## 12. Folder Structure

```text
src/ai/
  providers/
    openai/
      adapters/openai.adapter.ts        # IProvider impl (facade)
      services/
        auth.manager.ts
        config.manager.ts
        executor.ts
        stream.normalizer.ts
        usage.extractor.ts
        sanitizer.ts
        model.catalog.ts
      translators/
        request.translator.ts           # canonical -> OpenAI
        response.translator.ts          # OpenAI -> canonical
        error.mapper.ts
      models/                           # per-capability DTOs
        chat.dto.ts
        vision.dto.ts
        image.dto.ts
        embedding.dto.ts
        audio.dto.ts
        batch.dto.ts
      requests/                         # zod schemas for wire format
      responses/
      validators/                       # capability guards, quota guards
      controllers/                      # internal handlers invoked by PAL
      middleware/                       # idempotency, retry, circuit-breaker
      config/                           # defaults, feature flags
      events/                           # emitted domain events
      tests/
        unit/
        integration/
        contract/                       # against recorded fixtures
        mocks/openai.mock.ts
    shared/                             # cross-provider utilities reused here
  core/                                 # PAL interfaces (from 00v)
```

Every directory has a single reason to change (SRP).

---

## 13. Security

- Keys in Vault; envelope encryption for BYOK; automatic rotation; zero plaintext logging (`Authorization` scrubbed by logger).
- RBAC slugs: `ai.openai.invoke`, `ai.openai.byok.manage`, `ai.openai.config.write`, `ai.openai.batch.submit`, `ai.openai.usage.read`.
- Prompt sanitization pipeline (PII, secrets regex, allowlist of domains for tool URLs).
- Zod validation on every request; hard caps on `max_output_tokens`, tool count, attachment size, image dimensions.
- Data-privacy: request `store=false` on Responses API where policy demands no retention; enterprise ZDR flag configurable per tenant.
- Audit every config change and BYOK key operation with actor + diff.
- OWASP LLM Top 10 controls: prompt injection defense (system-prompt isolation, tool allowlists), output handling (no raw HTML rendering), model DoS caps, supply-chain checks on SDK version pinning.

---

## 14. Performance

- HTTP/2 keep-alive pool per region (default 64 sockets/pod), tuned to observed concurrency.
- Streaming preferred for user-facing chat; TTFB SLO < 800ms p95.
- Response cache (Redis) keyed by SHA-256 of (model + normalized prompt + params); embeddings cached aggressively (30d), completions only when `cacheable=true`.
- Prompt caching leverages OpenAI's automatic cache; adapter orders messages to maximize prefix reuse.
- Batch API used for offline workloads > 1k requests; scheduler chooses batch vs realtime by SLA.
- Adaptive retry (avoid retry storms via token bucket).
- Parallel tool execution when Responses API returns multiple tool calls.

---

## 15. Monitoring

Golden signals per (model, region, endpoint):

- Availability, error rate, rate-limit rate, latency (p50/p95/p99), TTFT, tokens/sec, streaming disconnect rate.
- Business KPIs: cost per tenant/day, tokens per feature, cache hit ratio, tool-call success rate.
- Dashboards (Grafana/Metabase) fed by `ai_request_logs` rollups (`00u`).
- Alerting: PagerDuty on breach of SLOs (error rate > 2% for 5m, p95 latency > 2x baseline for 10m, circuit open > 3m).
- Synthetic canaries every 60s against each active model/region.

---

## 16. Logging & Auditing

- Structured JSON logs, correlation id = `run_id`; propagates `openai-request-id`.
- Split streams: `request`, `response-meta` (no full body unless debug flag), `error`, `usage`, `security`, `audit`.
- Prompt/response bodies stored only when tenant policy allows and only in encrypted cold store; default = metadata only.
- Immutable audit table (`ai_audit_records`) append-only; nightly hash-chain export for tamper evidence.

---

## 17. Cost Management

- Real-time cost computed in `UsageExtractor` from `openai_model_catalog` prices and returned usage (including cached and reasoning tokens).
- Aggregations: per request, user, team/workspace, tenant, feature, model, day/month.
- Budgets: soft (warn) at 80%, hard (block or downgrade) at 100%; enforced pre-request in PAL policy.
- Forecasting: 7/30/90-day linear + seasonal projection using rollups (`00u`); anomaly detection (>3σ vs 14-day mean) triggers alerts.
- Chargeback export (CSV/Parquet) for finance.

---

## 18. Testing Strategy

- **Unit.** Translators, mappers, sanitizer, usage math (deterministic).
- **Integration.** Mock OpenAI server (WireMock/msw) with recorded fixtures per model+capability; covers streaming, tool calls, JSON schema.
- **Contract.** Nightly job against OpenAI sandbox key validates request/response schemas; failures block deploys.
- **Performance.** k6 scenarios: 1k RPS chat unary, 200 concurrent streams, 10k embeddings batch.
- **Load.** Chaos: inject 429/5xx, latency spikes, stream disconnects; validate breaker + retry.
- **Security.** Prompt-injection corpus regression; secret-leak scanner on prompts/responses; SAST on adapter code.
- **Regression.** Snapshot canonical responses across snapshot models.

---

## 19. Scalability

- Stateless adapter -> horizontal scale on Edge Functions; migration lane to Kubernetes workers for Batch, Assistants, Realtime.
- Multi-region: adapters deployed in US/EU/APAC; tenant residency flag pins region; OpenAI EU data residency respected via API endpoint selection.
- HA: per-region circuit breakers with automatic failover to secondary region if policy allows (else fail closed).
- Sharded Redis for rate/idempotency; Postgres partitioning + read replicas for logs.
- Workflow Engine consumes canonical events; Marketplace surfaces OpenAI-backed capabilities as installable actions.
- Microservices path: extract adapter into a gRPC service once QPS or team boundaries justify it (Conway's law trigger, not premature).

---

## 20. Common Anti-Patterns

| Anti-pattern | Mitigation |
|---|---|
| Direct `openai` SDK import in modules | Lint rule + CI check banning `from "openai"` outside adapter |
| Hardcoded model strings | All models resolved via `ai_models`; PR check forbids literals |
| No retry / infinite retry | Central retry policy with cap + jitter + budget |
| No usage tracking | `UsageExtractor` mandatory in pipeline; missing usage = failed span |
| Blocking on long completions | Streaming default for chat; Batch for offline |
| Swallowed errors | Canonical `AiError` required; unmapped errors raise alerts |
| No abstraction | PAL is the only entry; adapter is internal |
| Weak security | Vault + BYOK + sanitizer + RBAC enforced by default |
| Logging prompts by default | Metadata-only; body logging is opt-in per tenant policy |
| Snapshot drift | Pin snapshots; alias only in dev |

---

## 21. Enterprise Best Practices

- **Architecture.** Adapter behind PAL, event-driven usage/audit, feature-flagged rollouts.
- **Security.** Zero-trust for keys, BYOK for enterprise, DLP on prompts, ZDR when required.
- **Performance.** Streaming default, cache aggressively, batch offline, pool connections.
- **Scalability.** Stateless + multi-region + circuit breakers + graceful degradation to smaller models.
- **Maintainability.** SRP per file, contract tests against OpenAI, model catalog as source of truth.
- **DX.** One canonical SDK (`@platform/ai`) with typed capability methods; local mock server; recorded fixtures.
- **Operations.** SLOs, error budgets, runbooks per error code, monthly cost reviews.
- **Cost.** Budgets + downgrades + prompt-cache-aware prompt design + batch scheduling.

---

## 22. Implementation Roadmap

| Phase | Objectives | Deliverables | Deps | Priority | Complexity | Validation |
|---|---|---|---|---|---|---|
| 1. Foundation | Adapter skeleton, Auth, Config, Vault wiring | `openai.adapter.ts`, tables, RLS, GRANTs | 00v | P0 | M | Health probe green, config CRUD |
| 2. Chat + Responses API | Unary + streaming chat, error mapping | Translators, StreamNormalizer, tests | 1 | P0 | M | Fixture + contract tests pass |
| 3. Structured Output + Tools | JSON schema strict, tool-call plumbing | Schema validator, tool-intent surface | 2 | P0 | M | Repair loop + tool tests |
| 4. Vision + Images | Multimodal input, image gen/edit | DTOs, storage offload | 2 | P1 | M | Golden images diff |
| 5. Embeddings | Batched embeddings, cache | Cache layer, dimensions negotiation | 1 | P1 | S | Recall benchmark |
| 6. Audio (TTS/STT) | Streaming TTS, verbose STT | Audio DTOs, chunked stream | 2 | P1 | M | WER + latency tests |
| 7. Usage + Cost | UsageExtractor, budgets, dashboards | `ai_usage_records`, Grafana | 1 | P0 | M | Cost within 0.5% of invoice |
| 8. Batch API | Submission, polling, offload | `openai_batch_jobs`, worker | 2 | P2 | M | 10k-row batch e2e |
| 9. BYOK | Per-tenant keys, rotation | `tenant_secrets`, admin UI | 1 | P1 | M | Rotate w/o downtime |
| 10. Multi-region | Region routing, residency pins | Region catalog, failover policy | 2,7 | P1 | L | Failover chaos test |
| 11. Agents + MCP | Agent runner integration, MCP servers | Agent runtime, MCP registry | 3 | P2 | L | Agent eval suite |
| 12. Realtime (WebRTC) | Voice sessions | Realtime service, session store | 6 | P3 | L | Live call SLO |
| 13. Fine-Tunes | FT job orchestration, model registry | FT tables, UI | 1 | P3 | M | FT model routable |
| 14. Governance | Policy engine, DLP, ZDR toggles | Policy service, audits | 1,7,9 | P1 | M | Audit chain verified |
| 15. Marketplace hooks | Expose capabilities as installable actions | Manifest, sandbox | 3,11 | P3 | M | Install/uninstall lifecycle |

---

## 23. Future Readiness

- **API evolution.** Translator layer isolates Responses API changes; Chat Completions kept as compat shim; new endpoints added as new translators without changing PAL contracts.
- **New models.** Catalog-driven; onboarding = catalog row + capability flags + price + region availability.
- **Agents.** Adapter emits tool-call intents; Agent Runner (in PAL) owns loops, memory, MCP; adapter stays stateless.
- **MCP.** MCP server registry per tenant; adapter passes tool descriptors to Responses API; auth per MCP server via `tenant_secrets`.
- **Fine-tunes.** Tenant-scoped FT models registered in `ai_models` with `owner_tenant_id`; router respects ownership.
- **Governance.** Per-tenant policy documents (retention, ZDR, region, allowed models); enforced pre-request; audited.
- **Multi-tenancy + multi-region.** Residency flags; per-region deployments; cross-region only via explicit policy.
- **Advanced tool calling.** Parallel tools, structured tool outputs, streaming tool arguments already accommodated by StreamNormalizer contract.
- **Future OpenAI features.** New capability -> new DTO + translator + validator + tests; PAL contract extended only when a new canonical task type is warranted.

---

**End of Blueprint.** This document is implementation-ready. Combined with `00v` (PAL) and `00r` (Model Selection), a senior team can deliver the OpenAI Integration Layer end-to-end without further architectural clarification.
