# Google Gemini Integration Architecture Blueprint

> Status: Architecture Specification | Audience: Senior Engineering | Horizon: 2026 - 2030
> Companion to: `00v-ai-provider-abstraction.md`, `00r-ai-model-selection.md`, `00w-openai-integration.md`

Google Gemini is integrated **exclusively as one adapter behind the AI Provider Abstraction Layer (PAL)**. Business modules never import a Google SDK directly. This document specifies the Gemini-specific adapter, its multimodal pipeline, storage, security, and operational surface.

---

## 1. Gemini Integration Overview

**Purpose.** Provide a first-class adapter that exposes every Gemini capability (Chat, long-context text, Vision, Documents/PDF, OCR, Audio, Video, Embeddings, Function Calling, Structured Output, Streaming, Batch, Live/Realtime, Agents/MCP) through the canonical `IProvider` contract.

**Business value.** Access to the strongest native multimodal model family and the largest production context windows (1M+ tokens). Enables document intelligence, video Q&A, and OCR features without stitching multiple vendors.

**Technical value.** Single choke point for auth, retries, streaming normalization, multimodal preprocessing, cost accounting, PII redaction, and audit. Isolates the platform from Google API drift (Gemini API vs Vertex AI, `generateContent` vs future surfaces).

**Why abstraction.** Vendor independence, blast-radius containment, regulatory portability (EU AI Act, data residency), and the ability to swap Gemini in/out per tenant, feature, or region without touching product code.

**Enterprise deployment.** Platform-owned Google AI Studio key by default; per-tenant BYOK; Vertex AI (workload identity, VPC-SC, CMEK, EU/US/APAC regions) for enterprise/regulated tenants. Supabase Edge Functions runtime, with a migration lane to Kubernetes workers for Batch, long video jobs, and Live sessions.

**Advantages of Gemini multimodal.** Native (not bolted-on) image/audio/video/PDF understanding, million-token context enabling whole-repo or whole-corpus prompting, cost-effective embeddings, and integrated Google Search grounding.

---

## 2. Overall Architecture

```text
+-----------------------------------------------------------+
| Business Modules (CMS, Chat, Forms, Workflow, Search, DAM)|
+------------------------+----------------------------------+
                         v
+-----------------------------------------------------------+
| AI Provider Abstraction Layer (00v)                       |
|  Router | Registry | Policy | Cost | Audit | Streaming    |
+------------------------+----------------------------------+
                         v
+-----------------------------------------------------------+
| Gemini Adapter (this document)                            |
|  Auth | Config | Translator | Media Pipeline | Executor   |
+------------------------+----------------------------------+
                         v
+-----------------------------------------------------------+
| Google APIs (Gemini API | Vertex AI | Files API | Batch)  |
+-----------------------------------------------------------+

Cross-cutting: Supabase Auth+RBAC, Postgres (config, logs, usage),
Redis (rate limits, idempotency, media handles), Supabase Storage
+ Files API for large media, Analytics (00u), Billing, Monitoring
(OTel), Workflow Engine, Marketplace (future).
```

The adapter is a **library + Edge Function surface**, never a public API. External traffic hits PAL endpoints; PAL selects the adapter.

---

## 3. Gemini Adapter Architecture

| Component | Responsibility |
|---|---|
| `GeminiAdapter` | Implements `IProvider`. Stateless facade. |
| `AuthManager` | Resolves API key (platform vs BYOK) or Vertex service-account/workload-identity token; handles token refresh, rotation. |
| `ConfigManager` | Loads model catalog, endpoints (AI Studio vs Vertex), timeouts, retries, feature flags per tenant/env/region. |
| `RequestTranslator` | Canonical `AiRequest` -> Gemini `generateContent` / `streamGenerateContent` / `embedContent` / `batchEmbedContents` / `files` payloads. |
| `MediaPipeline` | Preprocess/validate images, PDFs, audio, video; decide inline vs Files API; upload, cache handles, GC. |
| `Executor` | HTTP/2 client, retries with jitter, circuit breaker, idempotency keys where meaningful, SSE for streaming. |
| `ResponseTranslator` | Gemini response -> canonical `AiResponse`. Normalizes `candidates`, `finishReason`, `safetyRatings`, `usageMetadata`, function calls. |
| `StreamNormalizer` | `streamGenerateContent` chunks -> PAL canonical events (`token`, `tool_call`, `image`, `usage`, `done`, `error`). |
| `ErrorMapper` | Google status codes + error reasons -> canonical `AiError` taxonomy. |
| `UsageExtractor` | Extracts prompt/candidate/thoughts/cached tokens and media-unit costs; emits `ai_usage_records`. |
| `Sanitizer` | Prompt + file redaction hooks (PII, secrets) before egress. |
| `SafetyPolicy` | Applies tenant-configured `safetySettings` and post-response safety enforcement. |

Adapter is **pure**: no direct DB writes for business logic; emits events consumed by PAL cross-cutting services.

---

## 4. Supported Gemini Capabilities

| Capability | Gemini Surface | Canonical Task |
|---|---|---|
| Chat / Text | `generateContent`, `streamGenerateContent` | `chat`, `text.generate` |
| Long Context (1M+) | Same, with Files API + context caching | `chat.longcontext` |
| Vision / Image Understanding | `parts[].inlineData` or `fileData` (image/*) | `vision.analyze` |
| PDF / Document Analysis | `fileData` (application/pdf) via Files API | `document.analyze` |
| OCR | `vision.analyze` with structured-output schema | `ocr.extract` |
| Structured Output | `responseMimeType=application/json` + `responseSchema` | `structured.generate` |
| Function Calling | `tools[].functionDeclarations`, `toolConfig` | `chat` with `tools` |
| Code Generation | `generateContent` with code-tuned model | `code.generate` |
| Embeddings | `embedContent`, `batchEmbedContents` | `embedding.create` |
| Multimodal Embeddings | `embedContent` with image/video parts | `embedding.multimodal` |
| Audio (STT/understanding) | `fileData` (audio/*) | `audio.transcribe`, `audio.analyze` |
| Video Understanding | `fileData` (video/*) via Files API | `video.analyze` |
| Image Generation | `gemini-*-image` via `generateContent` w/ `responseModalities` | `image.generate`, `image.edit` |
| Streaming | SSE across all `stream*` surfaces | any + `stream=true` |
| Batch | Vertex AI Batch Prediction | `batch.submit` |
| Live / Realtime | Gemini Live API (WS/WebRTC) | `realtime.session` |
| Grounding | Google Search / Vertex Search tool | `chat` with `grounding` |
| Agents / MCP | Function calling + external MCP tools via Agent Runner | `agent.run` |

Unsupported permutations fail fast with `AiError.CAPABILITY_UNSUPPORTED` before HTTP egress.

---

## 5. Model Management

- **Catalog.** `ai_models` rows tagged `provider='gemini'` + `gemini_model_catalog` for specifics: `family` (2.5, 3.x), `variant` (pro/flash/flash-lite/image/live), `snapshot_id`, `context_window`, `max_output_tokens`, `modalities_in[]`, `modalities_out[]`, `supports_tools`, `supports_json_schema`, `supports_thinking`, `supports_grounding`, `supports_caching`, `region_availability[]`, `deprecation_date`, `replacement_model_id`, `endpoint` (`ai_studio` | `vertex`).
- **Discovery.** Daily job calls `models.list` on both AI Studio and Vertex publisher models; diffs to catalog; opens change ticket. Auto-enable is disabled.
- **Versioning.** Store alias (`gemini-2.5-pro`) and snapshot (`gemini-2.5-pro-002`). Production pins snapshots.
- **Deprecation.** `deprecation_date` triggers 60-day warning window then hard redirect via `replacement_model_id`; per-tenant opt-out.
- **Migration.** Swaps go through Model Selection Engine (`00r`) shadow/AB harness.
- **Regional availability.** Vertex regions enumerated per model; router honors tenant residency.

---

## 6. Authentication & Configuration

- **Modes.**
  1. **Google AI Studio API key** (default, single header `x-goog-api-key`).
  2. **Vertex AI** (enterprise) via service account or Workload Identity Federation -> short-lived OAuth access token; project + region required.
  3. **BYOK** per tenant (either mode) stored in `tenant_secrets` (AES-256-GCM, per-tenant DEK, KEK in KMS).
- **Rotation.** Dual-key window for API keys; for Vertex, rotate service-account keys or use keyless WIF. Health probe gates promotion.
- **Headers/params.** `x-goog-api-key`, `Authorization: Bearer` (Vertex), `x-goog-user-project` (billing project), `x-server-timeout`, `X-Goog-FieldMask` where useful.
- **Config surface.** `gemini_configurations` per tenant/env: endpoint (`ai_studio` | `vertex`), project, region, timeouts (connect 5s, read 120s, stream 900s, video jobs up to `LRO`), retries (max 3, base 500ms, jitter), rate limits (RPM/TPM), feature flags (`enable_files_api`, `enable_context_cache`, `enable_grounding`, `enable_batch`, `enable_live`, `enable_byok`), default `safetySettings`.
- **Precedence.** Request override -> tenant config -> env default -> platform default. Resolved config logged with each request.

---

## 7. Request Processing Pipeline

```text
1. PAL receives canonical AiRequest (Zod-validated).
2. Policy check: RBAC, feature flag, budget, PII policy, safety policy.
3. Router selects provider=gemini + model_id + endpoint (ai_studio|vertex).
4. AuthManager resolves credentials (BYOK / platform / WIF).
5. MediaPipeline:
     - validate mime, size, dimensions, duration
     - inline (< 20MB total request) OR upload to Files API
     - reuse cached file handles (TTL 48h)
     - build parts[] with inlineData or fileData
6. Sanitizer redacts prompt (configurable rules).
7. RequestTranslator builds `generateContent` / `streamGenerateContent` /
   `embedContent` payload; attaches tools, safetySettings, responseSchema,
   cachedContent handle (long context).
8. Executor: pooled HTTP/2, retries on 408/409/429/5xx with jitter,
   circuit breaker per (model, region, endpoint).
9. StreamNormalizer emits canonical events -> PAL SSE.
10. ResponseTranslator produces AiResponse.
11. UsageExtractor writes ai_usage_records + emits `ai.run.completed`.
12. Audit + Analytics events fan out (00u).
```

Every stage is OTel-instrumented (`ai.gemini.translate`, `ai.gemini.media`, `ai.gemini.http`, `ai.gemini.stream`).

---

## 8. Multimodal Processing

**Inputs supported.** Text, images (PNG/JPEG/WebP/HEIC), PDFs, DOCX/TXT/MD (rendered upstream), audio (MP3/WAV/FLAC/OGG/AAC), video (MP4/MOV/WebM/MPEG), mixed parts.

**Decision matrix.**

| Total size | Reuse expected | Path |
|---|---|---|
| < 20 MB single-shot | no | `inlineData` (base64) |
| >= 20 MB or > 32k tokens | possibly | Files API upload |
| Reused across requests | yes | Files API + Context Cache |
| Persistent tenant asset | yes | Supabase Storage + signed URL -> Files API upload lazily |

**Preprocessing.**
- Images: EXIF strip, auto-orient, optional downscale to model max (e.g. 3072 px), format normalize to JPEG/PNG.
- PDFs: page count check (respect model limit, e.g. 1000 pages), optional page range slicing, OCR-hint metadata.
- Audio: transcode to 16 kHz mono for STT-oriented calls when needed; duration cap per model.
- Video: FPS sampling hint (default 1 fps), duration cap; long videos chunked and processed in map-reduce via Workflow Engine.
- All media: AV scan (ClamAV) + MIME sniff (never trust client MIME); reject on mismatch.

**Storage.** Originals stay in Supabase Storage (tenant bucket, RLS). Files API handles cached in Redis keyed by `sha256(bytes)+tenant_id` with TTL matching Google's 48h limit. Garbage collector deletes orphaned Files API handles nightly.

**Validation.** Size, dimensions, duration, mime, page count, model capability match. Failures return `AiError.MEDIA_INVALID` with actionable details.

---

## 9. Response Processing

- **Unary.** Canonical `AiResponse { id, model, candidates[], tool_calls[], usage, finish_reason, safety, grounding, raw_provider_meta }`.
- **Streaming.** Canonical events: `start`, `delta.text`, `delta.thought`, `delta.tool_call`, `delta.image`, `delta.audio`, `citations`, `safety`, `usage`, `done`, `error`. Backpressure via async iterators; heartbeat 15s.
- **JSON / Structured.** `responseMimeType=application/json` + `responseSchema`; on parse failure -> one repair attempt, then `AiError.SCHEMA_VIOLATION`. Schemas kept flat and constraint-free (Gemini rejects overly bounded schemas); bounds enforced in prompt + code.
- **Function calls.** Returned as intents; PAL Agent Runner executes.
- **Vision / Document / OCR.** Structured schema wraps outputs (bounding boxes, page indices, tables); large results paginated.
- **Embeddings.** Batched (up to 250 per call for Gemini embeddings); dimensions per model.
- **Audio/Video.** Streamed transcripts with timestamps when supported; long jobs return LRO handles polled by workers.
- **Metadata.** Always propagate `x-goog-request-id`, `usageMetadata`, `safetyRatings`, `groundingMetadata`.

---

## 10. Error Handling

| Google | Canonical | Retry |
|---|---|---|
| 401 UNAUTHENTICATED | `AUTH_INVALID` | no |
| 403 PERMISSION_DENIED | `AUTH_FORBIDDEN` | no |
| 404 NOT_FOUND (model/file) | `MODEL_UNAVAILABLE` / `MEDIA_MISSING` | no |
| 400 INVALID_ARGUMENT | `REQUEST_INVALID` | no |
| 400 FAILED_PRECONDITION | `REQUEST_INVALID` | no |
| 400 safety-blocked | `POLICY_VIOLATION` | no |
| 429 RESOURCE_EXHAUSTED (rate) | `RATE_LIMITED` | yes |
| 429 quota | `QUOTA_EXCEEDED` | no |
| 408 / DEADLINE_EXCEEDED | `TIMEOUT` | yes |
| 500/502/503/504 UNAVAILABLE | `PROVIDER_UNAVAILABLE` | yes |
| stream aborted | `STREAM_INTERRUPTED` | yes (resume if idempotent) |
| `finishReason=SAFETY / RECITATION / BLOCKLIST` | `CONTENT_BLOCKED` | no |
| schema parse fail | `SCHEMA_VIOLATION` | one repair |
| Files API 415 | `MEDIA_UNSUPPORTED` | no |

Circuit breaker per (model, region, endpoint): opens at 50% error rate over 20 requests in 60s; half-open probes every 30s.

---

## 11. REST API Architecture

Exposed through PAL under `/api/v1/ai/*`; adapter invoked internally.

- `POST /ai/chat` (stream|unary)
- `POST /ai/text`
- `POST /ai/vision`
- `POST /ai/document` (PDF/analysis)
- `POST /ai/ocr`
- `POST /ai/embeddings` (text + multimodal)
- `POST /ai/audio/stt`, `POST /ai/audio/analyze`
- `POST /ai/video/analyze`
- `POST /ai/images` (generate/edit for `gemini-*-image`)
- `POST /ai/agents/run`, `GET /ai/agents/runs/{id}`
- `POST /ai/batch`, `GET /ai/batch/{id}` (Vertex Batch)
- `POST /ai/cache` (create context cache), `DELETE /ai/cache/{id}`
- `POST /ai/files` (proxy to Files API with tenant scoping)
- `GET  /ai/health/gemini`
- `GET  /ai/usage?tenant=&from=&to=`
- `GET  /ai/config` / `PATCH /ai/config`
- `POST /ai/test` (dry-run translator, no egress)

All endpoints: idempotency header, tenant RBAC, standard error envelope.

---

## 12. Database Design

```text
gemini_configurations(id, tenant_id, env, endpoint, gcp_project, region,
  api_key_ref, sa_ref, billing_project, timeouts jsonb, retries jsonb,
  rate_limits jsonb, feature_flags jsonb, safety_settings jsonb,
  created_at, updated_at)

gemini_model_catalog(model_id PK, family, variant, snapshot_id, endpoint,
  modalities_in text[], modalities_out text[], context_window int,
  max_output_tokens int, supports_tools bool, supports_json_schema bool,
  supports_thinking bool, supports_grounding bool, supports_caching bool,
  price_input_per_mtok numeric, price_output_per_mtok numeric,
  price_cached_input_per_mtok numeric, price_image_per_unit numeric,
  price_audio_per_second numeric, price_video_per_second numeric,
  region_availability text[], deprecation_date date,
  replacement_model_id text, status text)

gemini_media_handles(id, tenant_id, sha256, files_api_uri, mime,
  size_bytes, expires_at, refcount int, created_at)

gemini_context_caches(id, tenant_id, model_id, cache_name, ttl_seconds,
  token_count int, created_at, expires_at)

ai_request_logs(id, tenant_id, user_id, run_id, provider='gemini',
  model_id, endpoint, region, request_hash, prompt_tokens,
  candidate_tokens, thought_tokens, cached_tokens, media_units jsonb,
  latency_ms, ttft_ms, status, error_code, created_at)  -- partitioned monthly

ai_response_metadata(request_id FK, google_request_id, finish_reason,
  safety_ratings jsonb, grounding jsonb, tool_calls_count,
  output_bytes)

ai_usage_records(id, tenant_id, model_id, tokens_in, tokens_out,
  cached_in, media_units jsonb, cost_usd, currency, period_day, created_at)

ai_error_logs(id, request_id, code, message, retryable bool, attempt int,
  upstream_headers jsonb, created_at)

ai_health_probes(id, provider, region, model_id, endpoint, status,
  latency_ms, checked_at)

ai_audit_records(id, tenant_id, actor_id, action, target, diff jsonb,
  created_at)

gemini_batch_jobs(id, tenant_id, vertex_job_id, model_id, endpoint,
  status, input_uri, output_uri, error_uri, submitted_at, completed_at,
  request_count, cost_usd)
```

All tables tenant-scoped with RLS + explicit GRANTs per repo convention. Logs monthly-partitioned; retention tiered (hot 30d, warm 180d, archive to object storage).

---

## 13. Folder Structure

```text
src/ai/
  providers/
    gemini/
      adapters/gemini.adapter.ts        # IProvider impl (facade)
      services/
        auth.manager.ts                  # AI Studio key / Vertex OAuth / BYOK
        config.manager.ts
        executor.ts
        stream.normalizer.ts
        usage.extractor.ts
        sanitizer.ts
        safety.policy.ts
        media.pipeline.ts                # inline vs Files API decision
        files.client.ts                  # Files API + handle cache
        context.cache.ts                 # cachedContent lifecycle
        model.catalog.ts
      translators/
        request.translator.ts            # canonical -> Gemini
        response.translator.ts           # Gemini -> canonical
        error.mapper.ts
      models/                            # per-capability DTOs
        chat.dto.ts
        vision.dto.ts
        document.dto.ts
        embedding.dto.ts
        audio.dto.ts
        video.dto.ts
        image.dto.ts
        batch.dto.ts
      requests/                          # zod schemas of wire formats
      responses/
      validators/                        # capability + media guards
      controllers/                       # internal handlers invoked by PAL
      middleware/                        # idempotency, retry, breaker
      config/                            # defaults, feature flags, safety
      events/                            # emitted domain events
      tests/
        unit/
        integration/
        contract/                        # against recorded fixtures
        mocks/gemini.mock.ts
    shared/                              # cross-provider utilities
  core/                                  # PAL interfaces (from 00v)
```

Each directory has a single reason to change (SRP).

---

## 14. Security

- Keys/service accounts in Vault; BYOK in `tenant_secrets` with envelope encryption; automatic rotation; scrubbed from logs.
- Vertex preferred for regulated tenants: VPC-SC, CMEK, private endpoints, audit via Cloud Audit Logs mirrored into `ai_audit_records`.
- RBAC slugs: `ai.gemini.invoke`, `ai.gemini.byok.manage`, `ai.gemini.config.write`, `ai.gemini.batch.submit`, `ai.gemini.files.manage`, `ai.gemini.usage.read`.
- Prompt sanitization pipeline (PII, secrets regex, tool URL allowlist).
- File validation: MIME sniff, AV scan, size/dimension/duration/page caps, disallow executables and archives by default.
- Zod validation everywhere; hard caps on `maxOutputTokens`, tool count, attachments per request.
- `safetySettings` enforced per tenant policy; response `safetyRatings` audited.
- Data-privacy: Google AI Studio traffic may be used for product improvement unless disabled (Vertex is not); enterprise tenants default to Vertex or ZDR-equivalent settings.
- OWASP LLM Top 10 controls: prompt-injection defense (system-prompt isolation, tool allowlists, grounded-answer preference), output handling (no raw HTML render), DoS caps, SDK version pinning.

---

## 15. Performance

- HTTP/2 keep-alive pools per (endpoint, region), tuned to observed concurrency.
- Streaming by default for chat and long generations; TTFB SLO < 900 ms p95 (Flash) / < 1.5 s (Pro).
- **Context caching** for repeated long prompts (system, RAG corpus, video) to cut cost 75%+ and latency.
- Response cache (Redis) keyed by SHA-256 of (model + normalized prompt + params + media hashes); embeddings cached 30d.
- Files API handle cache (48h) with reference counting to avoid re-upload.
- Batch API for offline workloads > 1k requests or > 10 min tolerable latency.
- Adaptive retry with token bucket to avoid retry storms.
- Parallel function-call execution when model returns multiple.
- Media preprocessing pipeline runs in worker pool to keep Edge Function CPU free.

---

## 16. Monitoring

Golden signals per (model, endpoint, region):
- Availability, error rate, rate-limit rate, latency (p50/p95/p99), TTFT, tokens/sec, streaming disconnect rate, safety-block rate, cache hit ratio, Files API upload latency.
- Multimodal-specific: per-modality latency, per-modality error rate, media-unit throughput.
- Business KPIs: cost per tenant/day, tokens per feature, grounding usage, function-call success rate.
- Dashboards fed by `ai_request_logs` rollups (`00u`).
- Alerts: PagerDuty on SLO breach (error rate > 2% for 5m, p95 latency > 2x baseline for 10m, breaker open > 3m, safety-block rate spike).
- Synthetic canaries every 60s per active model/region including a multimodal probe.

---

## 17. Logging & Auditing

- Structured JSON logs, correlation id = `run_id`; propagate `x-goog-request-id`.
- Streams: `request`, `response-meta`, `error`, `usage`, `security`, `audit`, `media`.
- Prompt/response bodies stored only when tenant policy allows and only in encrypted cold storage; default metadata only.
- Media access logged separately (`media` stream) with file hash + size + mime.
- Immutable audit table (`ai_audit_records`) append-only; nightly hash-chain export for tamper evidence; Vertex tenants additionally mirror Cloud Audit Logs.

---

## 18. Cost Management

- Real-time cost in `UsageExtractor` from `gemini_model_catalog` prices and `usageMetadata` (prompt, candidate, thought, cached tokens) plus media-unit prices (image, per-second audio/video).
- Aggregations: per request, user, team, tenant, feature, model, day/month.
- Budgets: soft (warn) 80%, hard (block or downgrade to Flash-Lite) 100%; enforced pre-request in PAL policy.
- Context-cache accounting: track cache-hit tokens separately (billed at cached rate).
- Forecasting: 7/30/90-day linear + seasonal projection; anomaly detection (>3σ vs 14-day mean).
- Chargeback export (CSV/Parquet) for finance.

---

## 19. Testing Strategy

- **Unit.** Translators, mappers, sanitizer, media pipeline decisions, usage math.
- **Integration.** Mock Gemini server with recorded fixtures per model + capability; covers streaming, function calls, JSON schema, safety blocks.
- **Contract.** Nightly job against real Gemini sandbox validates request/response schemas across AI Studio and Vertex; failures block deploys.
- **Vision/Document.** Golden-set of images/PDFs with expected structured outputs; diff assertions with tolerance.
- **Performance.** k6 scenarios: 1k RPS Flash chat, 200 concurrent streams, 10k embeddings batch, 100 concurrent 50MB PDF analyses.
- **Load / Chaos.** Inject 429/5xx, latency spikes, stream disconnects, Files API failures; validate breaker + retry + fallback.
- **Security.** Prompt-injection corpus, safety-block regression, malicious file corpus (EICAR, malformed PDFs).
- **Regression.** Snapshot canonical responses across snapshot models.

---

## 20. Scalability

- Stateless adapter -> horizontal scale on Edge Functions; K8s workers for Batch, long video jobs, Live sessions.
- Multi-region: US, EU, APAC deployments; tenant residency flag pins region; Vertex regional endpoints respected.
- HA: per-region breakers with policy-gated failover; degrade path Pro -> Flash -> Flash-Lite before failing.
- Sharded Redis for rate/idempotency/media handles; Postgres partitioning + read replicas for logs.
- Long-context workloads leverage context cache + Files API to keep egress bounded.
- Multimodal workloads pipelined: preprocessing pool -> Files API -> model call, each independently scalable.
- Workflow Engine consumes canonical events; Marketplace exposes Gemini-backed capabilities as installable actions.
- Microservices path: extract adapter into gRPC service when QPS or team boundaries justify (Conway's law trigger).

---

## 21. Common Anti-Patterns

| Anti-pattern | Mitigation |
|---|---|
| Direct `@google/generative-ai` import in modules | Lint rule bans SDK imports outside adapter |
| Hardcoded model strings | All models resolved via `ai_models`; PR check blocks literals |
| Ignoring multimodal features | Capability router prefers native multimodal over pre-transcription/OCR pipelines |
| Inline base64 for large media | MediaPipeline auto-routes to Files API above threshold |
| No retry / unbounded retry | Central retry policy with cap + jitter + budget |
| Poor file validation | Mandatory MIME sniff + AV + size/dimension/duration caps |
| Weak error handling | Canonical `AiError` required; unmapped errors alert |
| No usage tracking | `UsageExtractor` mandatory; missing usage = failed span |
| No abstraction | PAL is the only entry; adapter internal |
| Bounded JSON schemas | Bounds in prompt + code, not schema; strict rejection on Gemini side |
| Ignoring safety blocks | `finishReason` inspected; blocked responses surfaced as `CONTENT_BLOCKED` |
| Snapshot drift | Pin snapshots; alias only in dev |

---

## 22. Enterprise Best Practices

- **Architecture.** Adapter behind PAL, event-driven usage/audit, feature-flagged rollouts, Vertex for enterprise.
- **Security.** Zero-trust for keys, BYOK, VPC-SC/CMEK on Vertex, DLP on prompts and media, safety policy per tenant.
- **Performance.** Streaming default, context caching, Files API reuse, Flash-first with Pro escalation.
- **Scalability.** Stateless, multi-region, graceful degradation, media preprocessing pool.
- **Maintainability.** SRP per file, contract tests, catalog as source of truth.
- **DX.** One canonical SDK (`@platform/ai`) with typed capability methods; local mock server; recorded fixtures.
- **Ops.** SLOs, error budgets, per-error-code runbooks, monthly cost reviews.
- **Cost.** Budgets + downgrades + context cache + Batch scheduling + embeddings cache.

---

## 23. Implementation Roadmap

| Phase | Objectives | Deliverables | Deps | Priority | Complexity | Validation |
|---|---|---|---|---|---|---|
| 1. Foundation | Adapter skeleton, Auth (AI Studio), Config, Vault | `gemini.adapter.ts`, tables, RLS, GRANTs | 00v | P0 | M | Health probe green, config CRUD |
| 2. Chat + Streaming | Unary + streaming `generateContent`, error mapping | Translators, StreamNormalizer, tests | 1 | P0 | M | Fixture + contract tests pass |
| 3. Structured Output + Tools | JSON schema, function calling, safety enforcement | Schema validator, tool-intent surface | 2 | P0 | M | Repair loop + tool tests |
| 4. Vision + Documents | Multimodal input, PDF analysis, Files API + handle cache | MediaPipeline, `gemini_media_handles` | 2 | P0 | L | Golden set diff |
| 5. Embeddings | Text + multimodal embeddings, batching, cache | Cache layer, dimensions negotiation | 1 | P1 | S | Recall benchmark |
| 6. Audio + Video | Long-media ingestion, LRO polling worker | Audio/Video DTOs, chunking | 4 | P1 | L | Duration + accuracy tests |
| 7. Usage + Cost | UsageExtractor with media units, budgets, dashboards | `ai_usage_records`, Grafana | 1 | P0 | M | Cost within 0.5% of invoice |
| 8. Context Cache | `cachedContent` lifecycle, hit accounting | `gemini_context_caches`, GC | 4 | P1 | M | Cost/latency reduction verified |
| 9. Vertex AI | Second endpoint, WIF/SA, regions, VPC-SC | Endpoint router, region catalog | 1,7 | P1 | L | EU/US/APAC canaries |
| 10. Batch (Vertex) | Job submission, polling, offload | `gemini_batch_jobs`, worker | 9 | P2 | M | 10k-row batch e2e |
| 11. BYOK | Per-tenant keys/SA, rotation | `tenant_secrets`, admin UI | 1 | P1 | M | Rotate w/o downtime |
| 12. Grounding | Google Search / Vertex Search tool | Grounding DTO, citation surface | 3 | P2 | S | Citation coverage tests |
| 13. Agents + MCP | Agent runner integration, MCP servers | Runtime hooks, MCP registry | 3 | P2 | L | Agent eval suite |
| 14. Image Generation | `gemini-*-image` generate/edit | Image DTO, storage offload | 4 | P2 | M | Golden images diff |
| 15. Live / Realtime | WS/WebRTC live sessions | Live service, session store | 6 | P3 | L | Live call SLO |
| 16. Fine-tunes | Vertex tuning jobs, tenant-scoped models | FT tables, UI | 9 | P3 | M | FT model routable |
| 17. Governance | Policy engine, DLP, region pins, safety tiers | Policy service, audits | 1,7,11 | P1 | M | Audit chain verified |
| 18. Marketplace hooks | Expose capabilities as installable actions | Manifest, sandbox | 3,13 | P3 | M | Install/uninstall lifecycle |

---

## 24. Future Readiness

- **Vertex AI.** Endpoint is a first-class config; workload identity, VPC-SC, CMEK, private endpoints ship in phase 9.
- **Gemini evolution.** Translator layer isolates API drift (Gemini API -> new surfaces); catalog-driven onboarding.
- **New models.** New capability -> new DTO + translator + validator + tests; PAL contract extended only when a new canonical task type is warranted.
- **Agents.** Adapter emits function-call intents; Agent Runner (PAL) owns loops, memory, MCP; adapter stays stateless.
- **MCP.** Per-tenant MCP registry; function declarations bridged from MCP tools; auth via `tenant_secrets`.
- **Fine-tunes.** Vertex tuning jobs; tuned models registered in `ai_models` with `owner_tenant_id`; router respects ownership.
- **Enterprise governance.** Per-tenant policy docs (retention, region, allowed models, safety tiers, grounding sources); enforced pre-request; audited.
- **Multi-tenancy + multi-region.** Residency flags; per-region deployments; cross-region only via explicit policy.
- **Advanced function calling.** Parallel tools, structured tool outputs, streaming tool arguments already accommodated.
- **Future Google AI platform features.** Live API, on-device Gemini Nano bridging, video generation (Veo) integrate as new capability adapters within the same folder structure.

---

**End of Blueprint.** Combined with `00v` (PAL), `00r` (Model Selection), and `00w` (OpenAI), a senior team can deliver the Google Gemini Integration Layer end-to-end without further architectural clarification.
