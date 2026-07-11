# Phase 9 | Enterprise AI Platform

Status: Approved Blueprint
Version: 1.0
Owners: CAIO, CTO, Principal AI Architect, MLOps Architect, AI Security Architect
Depends on: Phases 1-8 (Foundation, Data, Identity, Org, User, AuthZ, Tool, File)
Consumed by: Every current and future AI-powered tool, agent, workflow, and assistant

---

## 0. Executive AI Platform Strategy

TheDocTools AI Platform is the single intelligence plane for the ecosystem. It is model-agnostic, provider-agnostic, and multi-tenant by construction. Every prompt, embedding, generation, moderation, and agent step in the product flows through this platform. No tool, edge function, workflow, or assistant may call an AI provider directly.

Strategic pillars:

1. Vendor Independence | Abstract every provider behind a stable internal contract so we can add, swap, or drop providers without touching product code.
2. Responsible AI by Default | Moderation, PII redaction, injection defense, and audit are pre-request and post-response, always on, never opt-in.
3. Cost Governance | Every token, image, second of audio/video, and embedding is metered, attributed, and budget-enforced before it is spent.
4. Prompt-as-Product | Prompts are versioned artifacts with owners, approvals, tests, telemetry, and rollback, exactly like code.
5. Client-First When Possible | Honors Phase 1/7 privacy constraint: local/WASM inference for eligible tasks; server routing only when unavoidable (large models, cross-tenant workflows, agents).
6. Observability Everywhere | Every AI call emits a trace, a usage record, a cost record, and a domain event.
7. Extensible for 2035 | Multimodal (text, image, audio, video, 3D, code, tool-use) treated as first-class today so future modalities plug in without redesign.

---

## 1. Enterprise AI Architecture Blueprint

```text
                +--------------------------------------------------+
                |             Product / Tools / Agents             |
                |  (Phase 7 Tool Platform, Workflows, Assistants)  |
                +---------------------+----------------------------+
                                      |  SDK / REST / GraphQL / WS
                                      v
+--------------------------------------------------------------------------+
|                       AI Platform Gateway (Edge)                          |
|  AuthN (P3) | AuthZ (P6) | Tenant Ctx (P4) | Rate Limit | Quotas         |
|  Idempotency | Request ID | Trace Init | Schema Validation | Feature Flag|
+---------------------+---------------------+----------------------------+-+
                      |                     |                            |
                      v                     v                            v
              +---------------+     +----------------+           +----------------+
              | Pre-Moderation|     | Prompt Resolver|           | Credit Reserve |
              | (PII/Inject/  |     | (Registry+Ver) |           | (Token/Image/  |
              |  Toxicity)    |     |                |           |  Audio budget) |
              +-------+-------+     +--------+-------+           +--------+-------+
                      |                      |                             |
                      +----------+-----------+-----------+-----------------+
                                 v                       v
                        +------------------+   +-------------------+
                        |  Model Router    |-->|  Provider Adapter |
                        |  (cost/quality/  |   |  (OpenAI, Gemini, |
                        |   latency/policy)|   |   Anthropic, ...) |
                        +---------+--------+   +---------+---------+
                                  |                      |
                                  v                      v
                        +------------------+   +---------------------+
                        | Streaming Bridge |   | Fallback / Failover |
                        +--------+---------+   +----------+----------+
                                 |                        |
                                 v                        v
                        +--------------------------------------------+
                        |            Post-Moderation & DLP           |
                        +----------------------+---------------------+
                                               |
                                               v
                    +--------------------------+----------------------------+
                    |  Usage Meter | Cost Ledger | Audit | Outbox Events   |
                    +--------------------------+----------------------------+
                                               |
                    +--------------------------+----------------------------+
                    | Analytics | Observability (OTEL) | Feedback Store    |
                    +---------------------------------------------------- -+

     Side planes:
     - Knowledge Plane (RAG): indexing, chunking, embeddings, retrieval
     - Workflow Plane: DAG orchestration, agents, tool-calling, memory
     - Governance Plane: policies, approvals, SoD, model registry
```

Design invariants:

- Single ingress: all AI traffic enters through `ai-gateway` (edge function + SDK).
- Deterministic middleware chain: AuthZ | Moderate-In | Resolve Prompt | Reserve Credits | Route | Execute | Moderate-Out | Meter | Emit Events. Skipping a step is a policy violation.
- Every AI call is bound to `{tenant_id, org_id, workspace_id, user_id, tool_id, request_id, trace_id}` from Phase 4/5/6/7. No anonymous calls.
- Providers are stateless plugins; state (prompts, memory, credits, audit) is owned by the platform.

---

## 2. Prompt Library

### 2.1 Data model

```sql
public.prompts                 -- logical prompt (id, slug, category, owner_org, security_class)
public.prompt_versions         -- immutable versioned template + variables schema + params
public.prompt_variables        -- declared variables (name, type, required, default, source)
public.prompt_tags             -- many-to-many
public.prompt_categories       -- taxonomy (hierarchical)
public.prompt_localizations    -- (prompt_version_id, locale, body)
public.prompt_tests            -- golden inputs, expected assertions, eval config
public.prompt_reviews          -- approval workflow rows (reviewer, decision, notes)
public.prompt_scores           -- rolling quality/perf/cost scores per version
public.prompt_usage            -- per-call attribution (denormalized for analytics)
```

Every table follows Phase 2 conventions: `id uuid`, `tenant_id`, `created_at`, `updated_at`, `deleted_at`, RLS on, GRANTs explicit, outbox emits.

### 2.2 Prompt envelope

```jsonc
{
  "prompt_id": "prm_summarize_pdf",
  "version": "3.2.1",
  "type": "chat | completion | embedding | image | audio | video | tool",
  "security_class": "public | internal | confidential | restricted",
  "system": "You are ...",
  "messages": [{"role": "user", "content": "{{input}}"}],
  "variables": [{"name": "input", "type": "string", "required": true, "max_len": 20000}],
  "params": {"temperature": 0.2, "top_p": 0.9, "max_output_tokens": 1024},
  "routing_hints": {"quality_target": "high", "latency_ms_p95": 4000, "modality": "text"},
  "moderation_profile": "default",
  "eval_suite": "prm_summarize_pdf@golden-v3",
  "owner": {"org_id": "...", "team": "docs-ai"},
  "locales": ["en", "es", "de"],
  "tags": ["summarize", "pdf", "reader"]
}
```

- Immutable per version. Editing produces a new version (SemVer). Publishing requires passing eval + reviewer approval per security class.
- Dynamic prompts are templates + typed variables + optional pre-resolvers (RAG lookup, org profile, tool config). Templating engine: safe subset (Handlebars/LiquidJS-like) with sandboxed helpers; no arbitrary code, no network.
- Localization keyed by ICU MessageFormat; missing locale falls back to `default_locale`.
- Performance scores computed nightly from `prompt_usage + feedback + evals` (quality, latency p50/p95, cost/req, success rate, safety rate, hallucination rate). Exposed on the prompt detail UI and via API.
- Security classification drives who can view, edit, publish, and which providers/regions may execute it (see §12).

### 2.3 Lifecycle stages

`draft -> in_review -> approved -> published -> deprecated -> archived`. Only `published` versions are resolvable at runtime. Deprecated versions still execute for pinned callers with a warning banner and a hard sunset date.

---

## 3. AI Model Routing

### 3.1 Router responsibilities

Given a normalized `AIRequest` (prompt version + resolved variables + policy context), select one primary model and an ordered fallback list.

Inputs to the decision:

- Prompt `routing_hints` (quality target, latency SLO, modality, context length).
- Tenant / org routing policy (allowed providers, regions, data residency, allowed model tiers).
- Live provider health (`ai_provider_health` table, updated by probe workers).
- Cost table (`ai_model_pricing`).
- Live model scoreboard (`ai_model_scores`: quality-per-dollar, p95 latency, error rate, hallucination rate).
- Load balancer state (in-flight per provider, rate-limit headroom).

### 3.2 Routing strategies (composable)

| Strategy | Selection rule |
| --- | --- |
| `cost_optimized` | Cheapest model above quality floor |
| `quality_first` | Highest score model within latency SLO |
| `latency_first` | Lowest p95 latency meeting quality floor |
| `residency_locked` | Only providers/regions in tenant residency policy |
| `pin` | Force specific `provider/model@version` (governance) |
| `blend` | Multi-model N-of-M (e.g., 2 models, majority vote) |
| `cascade` | Try cheap model; escalate on low confidence |

Chosen strategy = merge of (prompt hint, tool config, org policy, platform default), with **policy always winning**.

### 3.3 Failover

- Deterministic ordered fallback list per request.
- Retries: idempotent 5xx / timeout / rate-limit → next model, capped at N=3.
- Circuit breaker per `provider/model` (Phase 12 SRE pattern): open on error-rate breach, half-open probes on cadence.
- Partial-response protection for streaming: if primary fails mid-stream, do not silently swap models; emit `stream.error` and surface to caller with a resumable token so the client can request a retry.

### 3.4 Multi-model execution

Supported modes: `race` (first success), `vote` (N models, majority), `judge` (M generators + 1 judge model). Every branch metered independently; result attribution stored on the decision.

### 3.5 Model registry & scoring

- `ai_models` (provider, model_id, modality, context_window, price_in, price_out, tokenizer, capabilities[]).
- `ai_model_versions` (immutable per provider revision).
- `ai_model_scores` (rolling window, per capability: reasoning, extraction, summarization, code, safety, cost-efficiency, latency).
- Weekly benchmarking pipeline replays a curated eval set across candidate models; scores gate their promotion to `general_availability`.

---

## 4. AI Providers

### 4.1 Provider abstraction

```ts
interface AIProvider {
  id: string;                      // "openai", "anthropic", "gemini", "bedrock:anthropic", ...
  capabilities: Capability[];      // ["chat", "embed", "image.gen", "audio.tts", ...]
  regions: string[];               // ["us-east", "eu-west", ...]
  execute(req: NormalizedAIRequest, ctx: RequestCtx): Promise<AIResponse | AIStream>;
  health(): Promise<ProviderHealth>;
  quota(): Promise<ProviderQuota>;
}
```

Supported adapters (day-1): OpenAI, Anthropic, Google Gemini, Azure OpenAI, AWS Bedrock, Groq, Mistral, Cohere, DeepSeek, xAI, Hugging Face Inference, Local (Ollama / vLLM). All plug into the same interface; no product code imports a provider SDK directly.

### 4.2 Provider governance tables

```sql
public.ai_providers            -- registry, status, capabilities, regions
public.ai_provider_credentials -- KMS-encrypted, per tenant if BYOK
public.ai_provider_health      -- rolling health metrics (uptime, error rate, p95)
public.ai_provider_quotas      -- per-tenant rate/concurrency ceilings
public.ai_provider_sla         -- declared SLA + measured SLO
public.ai_provider_pricing     -- per-unit price table, versioned
```

BYOK (Bring Your Own Key) is first-class: an org can bind its own provider credentials; the platform routes that tenant's traffic to those credentials and bills only platform overhead (not tokens). BYOK credentials are stored in Vault/KMS, never in `secrets` table plaintext, never in logs.

### 4.3 Regional routing

Data residency policy (Phase 4 org policy) restricts allowable provider regions. Router filters candidates by region before scoring. Cross-region spillover requires explicit tenant opt-in.

---

## 5. AI Credits Platform

### 5.1 Concepts

- **Credit** = internal unit of AI spend. Every model call converts to credits via a live conversion table (`ai_credit_pricing`).
- Types: `free`, `subscription`, `promo`, `purchased`, `granted`. Each has independent expiry, refundability, and consumption priority (usually free -> promo -> subscription -> purchased).
- Scopes: `platform`, `tenant`, `org`, `workspace`, `user`, `tool`. Budgets can be attached at any scope with hard or soft caps.

### 5.2 Tables

```sql
public.ai_credit_wallets         -- one per scope binding
public.ai_credit_grants          -- discrete grants (type, amount, expires_at, source)
public.ai_credit_ledger          -- append-only debits/credits/refunds/adjustments
public.ai_credit_reservations    -- pre-call holds (released or committed)
public.ai_credit_budgets         -- soft/hard caps per scope + window
public.ai_credit_alerts          -- 50/80/100% thresholds + notification channels
```

### 5.3 Reservation flow

1. Router estimates cost from prompt + selected model (input tokens known, output bounded by `max_output_tokens`, image/audio priced by declared size/duration).
2. `credits.reserve(wallet, estimated)` holds the funds. If any scope in the chain fails, request is rejected with `402 credit_exhausted` and a structured error including which scope hit its cap.
3. On completion, `credits.commit(reservation_id, actual)` writes the ledger row and releases the overhold; on failure, `credits.release(reservation_id)`.
4. Refunds are policy-driven (provider 5xx, moderation-blocked response, cancelled stream): configurable per tenant.

### 5.4 Budgets, quotas, forecasting

- Rolling budgets per day / week / month / billing period.
- Forecast job projects month-end spend from trailing 7/28 days; emits `ai.credit.forecast_over_budget` when projection > 100% of cap.
- Executive dashboard shows: current burn, forecast, top consumers (tool, prompt, user, org), cost-per-outcome metrics.

Integration: Phase 2 billing subsystem consumes the ledger for invoicing; Stripe/Paddle plans map to credit grants.

---

## 6. Prompt Versioning

- SemVer (`MAJOR.MINOR.PATCH`).
  - MAJOR: breaking variable schema or behavior change.
  - MINOR: additive variables, new locales, non-behavioral improvements.
  - PATCH: wording, safety tightening, cost-neutral tuning.
- Draft edits stored as `prompt_versions(status='draft')`. Publish requires: eval pass + reviewer approval + security-class-appropriate quorum (public: 1, confidential: 2 incl. security reviewer, restricted: 2 + CISO/AI-Governance).
- A/B testing via `prompt_traffic_splits(prompt_id, version_a, version_b, weight, guardrails)`. Auto-halt on quality/cost regression.
- Callers pin to `prompt_id@vX.Y` or `prompt_id@latest`. Deprecation emits `prompt.version_deprecated` events + in-product warnings; hard sunset enforced on `sunset_at`.
- Changelogs are mandatory; auto-published to prompt detail page. Rollback is a one-click `publish(previous_version)` with a required reason.
- Dependency graph tracks which tools, workflows, and agents reference each prompt version; publish/deprecate flows notify owners.

---

## 7. AI Analytics

Data pipeline: `ai_events` (raw) -> stream processor -> `ai_metrics` (aggregates) + `ai_analytics_*` marts.

Dashboards (roles gated via Phase 6):

- Executive: spend, forecast, ROI proxy (successful outcomes / credit), adoption growth.
- Product: prompt performance, feedback trends, hallucination rate, tool usage, drop-off in AI flows.
- Ops: provider health, latency SLOs, error budgets, queue depth, retry rates.
- Finance: cost by org / workspace / user / tool / model / region, chargeback exports.
- Trust & Safety: moderation triggers, jailbreak attempts, false-positive rate, human-review queue depth.

Feedback signals: thumbs up/down, structured rubric (accuracy, helpfulness, safety), regenerate/edit events, downstream conversion. Feedback attaches to `{request_id, prompt_version, model, tenant, user}` and feeds the scoring pipeline.

---

## 8. Token Usage Platform

- Token counting uses each provider's canonical tokenizer via bundled tokenizer libs; approximations only when a provider tokenizer is unavailable, flagged as `estimated=true`.
- Every response records `input_tokens`, `output_tokens`, `reasoning_tokens`, `cached_input_tokens`, `image_units`, `audio_seconds_in/out`, `video_seconds`, `embedding_tokens`, per branch (for blend/vote/judge).
- Real-time counters exposed via `/ai/usage/live` (SSE) for UI meters.
- Optimization advisor recommends: prompt shortening (auto-diffed), caching candidates (prompt or response), cheaper model swaps, context truncation via summarization, embedding cache reuse.
- Hard limits enforced at gateway: per-request token cap, per-minute concurrency, per-day tokens per user/org/workspace. Overflows return `429 quota_exceeded` with the offending scope named.

---

## 9. AI Moderation

Two-phase, always-on:

- **Pre-request**: input classification (toxicity, self-harm, sexual, violence, hate, PII, secrets, prompt-injection heuristics, jailbreak patterns, org-defined policies).
- **Post-response**: output classification + PII/secret scan + response-integrity checks (schema conformance for structured outputs).

Layers:

1. Deterministic filters (regex/allowlist/blocklist, secret-scanner rulesets, org keyword lists).
2. ML classifiers (small local models for latency, provider moderation APIs for depth).
3. Prompt-injection defenses: instruction-hierarchy tagging, tool-use gating (untrusted content cannot invoke tools), retrieval attribution boundaries.
4. Human review queue for `restricted` classes, appeals, and disputed blocks.

Every moderation decision writes to `ai_moderation_logs` (input hash, verdict, categories, confidence, model, action, reviewer). Compliance exports available per tenant.

Policies are tenant-configurable within platform-mandated floors (e.g., CSAM detection cannot be disabled).

---

## 10. AI Workflow Engine

Reuses Phase 7 pipeline DAG but adds AI-native nodes:

- Nodes: `llm.chat`, `llm.tool_call`, `embed`, `rag.retrieve`, `moderate`, `judge`, `branch`, `map`, `human.approval`, `memory.read/write`, `tool.invoke` (Phase 7), `file.op` (Phase 8), `wait`, `webhook`, `schedule`.
- Agent runtime: ReAct-style loop with bounded steps (default 50), typed tool schemas, deterministic tool registry per agent, per-step budget and time caps.
- Memory tiers: short-term (conversation buffer), working (task scratchpad), long-term (RAG-backed, per-scope namespace: user/workspace/org).
- Retries per node with exponential backoff and jitter; idempotency keys required for side-effecting nodes.
- Human-in-the-loop nodes pause the DAG, emit `workflow.awaiting_approval`, and resume via signed callback.
- Scheduling: cron + event triggers via outbox subscriptions.
- Full execution trace stored in `ai_workflow_runs` + `ai_workflow_steps` with input/output snapshots (redacted per security class).

---

## 11. AI Knowledge Platform (RAG)

### 11.1 Pipeline

```text
Source (File Platform P8, URL, API, Connector)
   -> Ingest (parse, normalize, language detect)
   -> Chunk (semantic + structural, overlap-tuned per doc type)
   -> Enrich (metadata: tenant, workspace, ACL, tags, freshness)
   -> Embed (routed via provider abstraction)
   -> Upsert (vector store + metadata store)
   -> Refresh (change-data-capture from P8 file events)
```

### 11.2 Storage

- Vector store adapter (pgvector default; pluggable Pinecone/Weaviate/Qdrant/Milvus).
- Metadata store: Postgres `ai_knowledge_chunks` with rich filters.
- Hybrid search: BM25 (tsvector) + vector cosine; RRF fusion.

### 11.3 Retrieval

- Query rewriter (HyDE / multi-query) optional per KB.
- Metadata filtering **always** includes tenant + ACL predicates from Phase 6 `authorize()`; retrieval that cannot prove authorization is dropped, never returned.
- Context assembler enforces model context budget: rank -> dedupe -> compress -> stitch, with citations preserved.
- Freshness policy per KB (real-time, hourly, daily); stale chunks flagged in citations.

### 11.4 Access control

Knowledge base = a resource in Phase 6; permissions cascade (KB > collection > document > chunk). Sharing produces signed retrieval scopes with TTL.

---

## 12. AI APIs & SDK

### 12.1 REST (v1)

```
POST   /v1/ai/chat                (streaming SSE optional)
POST   /v1/ai/embeddings
POST   /v1/ai/images
POST   /v1/ai/audio/speech
POST   /v1/ai/audio/transcribe
POST   /v1/ai/video
POST   /v1/ai/moderate

GET    /v1/prompts, POST /v1/prompts, GET/PUT/DELETE /v1/prompts/{id}
POST   /v1/prompts/{id}/versions, /publish, /rollback, /test

GET    /v1/models, /providers, /providers/{id}/health

POST   /v1/workflows, /workflows/{id}/run, GET /v1/runs/{id}

POST   /v1/knowledge/bases, /bases/{id}/documents, /search

GET    /v1/credits/wallets/{scope}, POST /v1/credits/grants
GET    /v1/usage, /usage/live (SSE)

GET    /v1/analytics/*
```

Standards: REST v1, OpenAPI 3.1, RFC 7807 errors, cursor pagination, ETags, idempotency keys required on all mutating and generative endpoints. GraphQL surface exposes read-only analytics and prompt catalog (never mutations, never credentials).

### 12.2 Streaming

SSE by default; WebSocket for bidirectional agent sessions. Stream frames: `token`, `tool_call`, `tool_result`, `citation`, `usage`, `moderation`, `error`, `done`. Cancellation via `DELETE /v1/runs/{id}` propagates to provider.

### 12.3 SDK

`@thedoctools/ai-sdk` (TS-first, Python later) wraps: auth, retries, streaming, tool-schema helpers, prompt-pinning, and typed responses. No provider imports leak through.

### 12.4 Webhooks & events

See Domain Event Catalog (§13).

---

## 13. AI Domain Event Catalog

Published via Phase 2 outbox, versioned schemas:

- `ai.request.received`, `ai.request.rejected`, `ai.request.completed`, `ai.request.failed`
- `ai.stream.started`, `ai.stream.chunk`, `ai.stream.completed`, `ai.stream.cancelled`
- `ai.provider.failover`, `ai.provider.circuit_opened`, `ai.provider.circuit_closed`
- `ai.model.selected`, `ai.model.escalated`
- `ai.moderation.blocked_in`, `ai.moderation.blocked_out`, `ai.moderation.flagged`
- `ai.pii.detected`, `ai.injection.detected`, `ai.jailbreak.detected`
- `ai.credit.reserved`, `ai.credit.committed`, `ai.credit.refunded`, `ai.credit.budget_threshold`, `ai.credit.exhausted`
- `ai.prompt.published`, `ai.prompt.deprecated`, `ai.prompt.rollback`
- `ai.workflow.started`, `ai.workflow.step_completed`, `ai.workflow.awaiting_approval`, `ai.workflow.completed`, `ai.workflow.failed`
- `ai.knowledge.ingest_started/completed/failed`, `ai.knowledge.refresh`, `ai.knowledge.access_denied`
- `ai.feedback.submitted`

Webhook subscriptions are per-tenant, signed (HMAC), replayable, with dead-letter queue.

---

## 14. Monitoring & Observability

- OpenTelemetry throughout: every request produces a trace spanning gateway -> moderate -> router -> provider -> post-moderate -> meter.
- Metric families: request rate, error rate, p50/p95/p99 latency, tokens/sec, cost/sec, queue depth, retry rate, circuit state, moderation-trigger rate, cache hit rate, credit-burn rate.
- Logs are structured JSON with `request_id`, `trace_id`, `tenant_id`, `prompt_id@version`, `model`, `credit_scope`; payloads redacted per security class.
- Alerting SLOs (initial): gateway availability 99.95%, chat p95 latency < 4s @ default quality, moderation false-negative rate below threshold, credit-reservation success 99.99%.
- Executive dashboards updated at 5-minute cadence; ops dashboards at 30s.

---

## 15. Security, Governance & Compliance

- Identity/AuthN: Phase 3. AuthZ: every AI call gated by Phase 6 `authorize()`, permission `ai:invoke:<capability>` scoped to `{prompt, model_tier, provider, region}`.
- Tenant isolation: every table has `tenant_id` + RLS; vector queries always carry tenant predicate.
- Secrets: provider credentials in Vault/KMS; BYOK per tenant; automatic rotation; never logged, never returned by API.
- Data handling: default `zero-retention` request mode where provider supports it; opt-in caching with encryption-at-rest and TTL; training-on-tenant-data is opt-in only, org-admin gated, contractually enforced.
- PII/DLP: detectors in pre and post moderation; redaction map stored server-side so responses can re-hydrate to the user without leaking to providers when policy requires.
- Explainability: every response can be traced back to `{prompt_version, model, retrieved_chunks, tool_calls, moderation_decisions}`; user-facing "Why this answer" surface where product exposes it.
- Audit: append-only `ai_audit_logs`, retained per tenant compliance profile.
- Frameworks: SOC 2 Type II, ISO 27001, ISO 42001 (AI MS), GDPR, CCPA, HIPAA-ready (BAA-covered providers/regions), EU AI Act risk classification per prompt.
- SoD: prompt authors cannot approve their own restricted-class publishes; model registry changes require security + governance reviewers.

---

## 16. Multi-Provider Failover Strategy

- Health probes per `provider/model/region` on 30s cadence.
- Circuit breaker: open at >5% error rate over 60s window or 3 consecutive timeouts; half-open probe every 30s.
- Failover order derived from routing decision, filtered by residency + capability parity.
- Provider-outage runbook auto-invoked when a provider's platform-wide breaker opens: reroute policy applies weighted shift to healthy providers; ops alerted; status page updated.
- Graceful degradation modes: `quality_downgrade` (allow cheaper model), `feature_off` (disable non-critical AI features), `queue_and_retry` (async completion with webhook).

---

## 17. Cost Optimization Strategy

- Cascade routing (cheap-first with confidence gating).
- Response caching keyed by `(prompt_version, canonical_inputs, model, params)` with tenant scoping and TTL; opt-in per prompt.
- Embedding cache keyed by content hash.
- Prompt compression (auto-summary of long contexts) and structured-output enforcement to cut retries.
- Batch APIs for offline embedding / classification jobs.
- Regional routing to lowest-cost compliant region.
- Nightly optimization report per org with top 20 cost-reduction candidates.

---

## 18. Scalability Strategy

- Stateless gateway workers behind autoscaling load balancer; per-provider concurrency pools.
- Queue-first for long/heavy jobs (video, batch embeddings, RAG ingest).
- Horizontally sharded usage meter and credit ledger (by `tenant_id`).
- Vector store sharded per tenant tier; hot tenants isolated.
- Backpressure signals surfaced to SDK for client-side throttling.
- Multi-region active-active for gateway and metadata; region-affinity for tenant data.

Target: 10M+ AI requests/day platform-wide, 1M concurrent streams peak, sub-second time-to-first-token p95 for chat on default tier.

---

## 19. Disaster Recovery Strategy

- RPO: 5 min for metadata, prompts, credits, audit; 15 min for analytics marts.
- RTO: 30 min for gateway + core routing; 2 h for analytics/knowledge ingest.
- Cross-region replicas for Postgres, vector store, object store (P8).
- Provider-outage isolation: failure of any single provider must not degrade platform below `quality_downgrade` mode.
- Quarterly game days: simulate provider outage, region loss, credential compromise, prompt-registry corruption.
- Immutable backups of prompt registry and audit logs (WORM), retained per compliance profile.

---

## 20. Enterprise Readiness Assessment

| Dimension | Score /10 | Notes |
| --- | --- | --- |
| Vendor independence | 9 | Adapter contract covers all major providers day-1 |
| Prompt lifecycle | 9 | Versioning, approvals, evals, A/B, rollback |
| Cost governance | 9 | Reservation-ledger model with multi-scope budgets |
| Safety & moderation | 9 | Two-phase, layered, tenant-tunable within floors |
| Observability | 9 | OTEL end-to-end, structured events, dashboards |
| Security & compliance | 9 | RLS, KMS, DLP, ISO 42001 + SOC2 alignment |
| Scalability | 8 | Sharded meter/ledger, queue-first heavy jobs |
| Extensibility | 9 | Multimodal-first data model, plugin providers |
| DX / SDK | 8 | Single SDK, typed streams, prompt pinning |
| Governance | 9 | SoD, approvals, EU AI Act risk classification |

Composite: **88/100**. Go for Phase 10.

---

## 21. Performance Assessment

- Gateway overhead budget: <=40 ms p95 (auth + moderate-in + route + reserve).
- Streaming TTFT p95: <=800 ms on default chat tier.
- Embedding batch: >=5k chunks/sec/region.
- Vector search p95: <=120 ms for top-k=10 within tenant shard.
- Credit reservation p95: <=15 ms.

---

## 22. Risk Assessment (top 10)

1. Provider concentration risk | mitigated by multi-provider, BYOK, circuit breakers.
2. Prompt injection / data exfiltration | mitigated by instruction hierarchy, tool gating, output DLP.
3. Cost runaway from agent loops | mitigated by per-run credit caps, step caps, budget alerts.
4. PII leakage to providers | mitigated by redaction, zero-retention modes, residency routing.
5. Model drift / regression | mitigated by nightly evals + auto A/B halt.
6. Hallucination in high-stakes tools | mitigated by RAG grounding, judge models, confidence thresholds.
7. Rate-limit cascades under provider outage | mitigated by circuit breakers + graceful degrade.
8. Vector store poisoning | mitigated by ingest ACLs + provenance + content-hash dedupe.
9. Credential compromise | mitigated by KMS, rotation, break-glass audit.
10. Regulatory shift (EU AI Act, US state laws) | mitigated by per-prompt risk class + policy hooks.

---

## 23. Technical Debt Prevention

- No direct provider SDK imports in product code (lint rule).
- No prompts as string literals in product code (lint rule; must be `promptRef("prm_x@1.2")`).
- No credits math in product code (only via `credits.*`).
- No moderation bypass flags in production configs.
- Contract tests per provider adapter, per capability, in CI.
- Every new model gets a scorecard row before it can be routed to.
- Deprecation calendar enforced by CI (fails build if a referenced prompt version is past sunset).

---

## 24. Future AI Roadmap (2026 - 2035)

- 2026: Agents GA, multimodal (image/audio) GA, BYOK GA, prompt marketplace beta.
- 2027: On-device inference (WASM/WebGPU) for eligible tools; federated evaluation.
- 2028: Fine-tuning pipelines per tenant (private adapters, LoRA), synthetic-data governance.
- 2029: Cross-tenant privacy-preserving aggregate learning (opt-in).
- 2030: Autonomous workflow generation from natural-language specs.
- 2031-2033: Continuous learning loops with human oversight; formal-verification-assisted prompts for regulated tools.
- 2034-2035: Neuro-symbolic reasoning integration, real-time multimodal collaboration agents, standards-aligned AI safety certifications.

---

## 25. Top 100 AI Platform Recommendations (condensed)

Grouped; each item is mandatory unless marked (opt).

Architecture (1-15): single ingress; deterministic middleware chain; stateless workers; sharded meter/ledger; multi-region active-active; queue-first heavy jobs; SDK-only client access; typed prompt envelopes; provider adapter contract; router pluggable strategies; circuit breakers per model; graceful-degrade modes; feature flags per capability; kill switches per provider; blue/green for gateway.

Prompts (16-30): SemVer; approvals per class; eval suites gate publish; A/B with auto-halt; deprecation calendar; localization; typed variables; sandboxed templating; changelogs; dependency graph; scoring pipeline; owner + team assignment; security class; test fixtures; golden replay.

Routing/Models (31-45): scoreboard-driven selection; policy overrides scoreboard; residency filter first; capability parity for failover; cascade for cost; blend/vote for quality; judge model support; model registry immutability; provider health probes; per-tenant provider allowlist; BYOK; regional routing; adapter contract tests; new-model scorecard gate; sunset dates on models.

Credits/Cost (46-58): reservation-ledger; multi-scope budgets; alerts at 50/80/100%; forecast job; refund policy; response cache; embedding cache; prompt compression; batch APIs; nightly optimization report; per-run agent budget; per-request token cap; chargeback exports; Finance dashboard.

Safety (59-72): pre and post moderation; deterministic + ML layers; injection defenses; jailbreak detection; PII/secret DLP; instruction-hierarchy tagging; untrusted-content tool gating; human-review queue; appeals; platform-mandated floors; per-tenant custom rules; moderation log immutability; false-positive tracking; red-team suite in CI.

Workflows/Knowledge (73-84): typed nodes; bounded agent steps; idempotent side-effect nodes; human-approval nodes; memory tiers with ACL; RAG ACL predicates always applied; hybrid search; citation preservation; freshness policy; change-data-capture ingest; per-KB retention; vector isolation per tenant tier.

Observability (85-92): OTEL everywhere; structured logs; per-request cost/latency/tokens; feedback capture; executive dashboards; SLO burn alerts; error budgets; game days.

Security/Governance (93-100): SoD; ISO 42001 alignment; EU AI Act classification; SOC2/ISO27001; GDPR; HIPAA-ready regions; audit immutability; incident response runbooks.

---

## 26. Go / No-Go for Phase 10

Decision: **GO**.

Rationale: The AI Platform blueprint is complete, aligned with Phases 1-8, vendor-neutral, cost-governed, safety-hardened, observable, and scalable. It integrates cleanly with Tool Platform (P7) as the intelligence layer and File Platform (P8) as the artifact plane. It provides the contracts required for later phases (payments, notifications, analytics, marketplace) to consume AI capabilities without redesign.

Next: **Phase 10**.
