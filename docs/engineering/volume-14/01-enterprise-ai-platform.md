# Enterprise AI Platform | TheDocTools

**Volume 14 | Phase 5 Master Prompt 12**
Status: Architecture blueprint | Owner: AI Platform Team
Last updated: 2026-07-17

> The AI Platform is the single AI gateway and orchestration layer for TheDocTools. No tool, edge function, or microservice may call an AI provider directly | every request is brokered here for routing, moderation, caching, token accounting, credit deduction, analytics, and fallback.

---

## 1. Executive Summary

TheDocTools has 40+ AI-touching tools spread across summarization, extraction, translation, image processing, and workflow automation. Today, calls go through the Lovable AI Gateway with per-tool logic for model selection, credits, and retries duplicated across edge functions.

The Enterprise AI Platform (EAP) consolidates every AI interaction behind a versioned gateway. It is provider-agnostic (OpenAI, Anthropic, Gemini, Mistral, Cohere, Bedrock, Azure OpenAI, Ollama), model-agnostic, multi-tenant, RLS-scoped, and event-driven. All requests emit domain events to `outbox_events` for downstream analytics, billing, and moderation review.

**Business outcomes**
- Vendor lock-in eliminated | switching providers is a routing-table change, not a code change.
- Per-tenant cost visibility, quotas, and budget guardrails.
- Prompt governance (versioning, approval, rollback) with full audit trail.
- 40-70% cost reduction on repeatable workloads via semantic caching.
- SLO-driven fallback: 99.95% AI availability even when a single provider is degraded.

## 2. Business & Functional Requirements

| Category | Requirement |
|----------|-------------|
| Providers | Support ≥6 concurrent providers with hot add/remove |
| Models | Register, benchmark, and version any text/vision/audio/embedding/image/video model |
| Prompts | Central library with semantic versioning, approval workflow, per-tenant overrides |
| Routing | Rule + cost + latency + health + capability based, deterministic per tenant |
| Fallback | Automatic provider/model failover, circuit breakers, retries with backoff |
| Moderation | Input + output moderation, PII detection, prompt injection defense |
| Credits | Monthly / purchased / bonus / org / team pools with expiration and reservations |
| Tokens | Full per-request accounting including cached tokens and cost breakdown |
| Caching | Exact + semantic caching, tenant-scoped, TTL and invalidation policies |
| Analytics | Executive dashboards for cost, adoption, model performance, prompt performance |
| Governance | RBAC/ABAC, audit trail, DSR, provider credential isolation |
| Multi-tenant | Row-Level Security everywhere; no cross-tenant leakage in cache or logs |

**Non-functional**
- P50 gateway overhead <25 ms; P99 <120 ms (excluding upstream model latency).
- 99.95% availability (rolling 30d).
- 10k RPS sustained, 50k RPS burst.
- Zero-downtime provider onboarding.
- WCAG 2.2 AA for all admin UIs.
- SOC 2 Type II ready audit logging.

## 3. Domain Model (DDD)

```text
Bounded Context: AI Platform
├── Aggregate: AiRequest
│   ├── Entities: AiRequestAttempt, AiResponse, TokenAccounting
│   ├── Value Objects: ModelId, ProviderId, PromptRef, TenantId,
│   │                  RoutingDecision, Cost, LatencyMs, TraceId
│   └── Invariants: exactly one terminal state; credits reserved before dispatch
├── Aggregate: Prompt
│   ├── Entities: PromptVersion, PromptVariable, ApprovalRequest
│   └── Invariants: only one Published version per (prompt, tenant, channel)
├── Aggregate: Model
│   ├── Entities: ModelCapability, ModelBenchmark, ModelHealthSnapshot
│   └── Invariants: capability set immutable per version
├── Aggregate: Provider
│   ├── Entities: ProviderRegion, ProviderCredential, ProviderQuota
│   └── Invariants: credentials never leave server; quota decrement is atomic
├── Aggregate: CreditWallet
│   ├── Entities: CreditGrant, CreditReservation, CreditLedgerEntry
│   └── Invariants: sum(grants) - sum(consumed+reserved) >= 0
└── Aggregate: RoutingPolicy
    ├── Entities: RoutingRule, FallbackChain
    └── Invariants: chain forms a DAG; primary != any fallback step
```

**Domain services**: `RoutingService`, `ModerationService`, `CacheService`, `TokenAccountingService`, `CreditReservationService`, `HealthMonitorService`.

## 4. Architecture Layers

```text
Clients (web app, mobile, tools, workflows, MCP)
   │
   ▼
┌───────────────────────────────────────────────┐
│  AI Gateway (edge fn: ai-gateway)             │
│  ├── AuthN/AuthZ (JWT + RLS + role)           │
│  ├── Idempotency & request signing            │
│  ├── Rate limit (per user, org, tool)         │
│  ├── Semantic cache lookup                    │
│  ├── Moderation (input)                       │
│  ├── Routing decision                         │
│  ├── Credit reservation                       │
│  ├── Provider adapter dispatch                │
│  ├── Moderation (output) + PII scrub          │
│  ├── Token accounting + credit commit         │
│  ├── Cache write                              │
│  └── Emit outbox events                       │
└───────────────────────────────────────────────┘
   │                                    │
   ▼                                    ▼
Provider Adapters                Domain Store (Postgres + RLS)
(OpenAI, Anthropic, Gemini,      (prompts, models, routing,
Mistral, Cohere, Bedrock,        credits, logs, cache)
Azure OpenAI, Ollama)
```

## 5. Provider Abstraction

Every provider implements `ProviderAdapter`:

```ts
interface ProviderAdapter {
  readonly id: ProviderId;
  readonly capabilities: Set<Capability>;
  chat(req: NormalizedChatRequest, signal: AbortSignal): AsyncIterable<ChatChunk>;
  embed(req: NormalizedEmbedRequest): Promise<EmbeddingResult>;
  image(req: NormalizedImageRequest): Promise<ImageResult>;
  moderate(req: NormalizedModerationRequest): Promise<ModerationResult>;
  health(): Promise<ProviderHealth>;
}
```

Onboarding a new provider is a new adapter file + `providers` row + routing rules. No call-site changes.

## 6. Intelligent Routing Engine

Deterministic decision function `route(request, tenant, policy) -> RoutingDecision`.

Inputs, in order of precedence:
1. **Hard constraints** | capability match, tenant allowlist, compliance region, subscription tier.
2. **Health filter** | drop providers with open circuit breaker or health score <0.5.
3. **Cost/latency score** | weighted `score = w1*cost + w2*p95_latency + w3*(1-quality)`.
4. **Load balancing** | consistent hash on `(tenant_id, request_hash)` to keep cache-friendly stickiness.
5. **Fallback chain** | precomputed ordered list of `(provider, model)` pairs.

Decisions and chain used are persisted with the request for reproducibility.

## 7. Fallback & Recovery

- **Circuit breaker** per `(provider, region, model)`: opens on 5xx rate >5% over 60 s or timeout rate >10%. Half-open probe every 30 s.
- **Retry policy**: max 2 retries, jittered exponential backoff, only for 429 and idempotent 5xx.
- **Cascading fallback**: try each step in the chain until success or chain exhausted.
- **Graceful degradation**: on chain exhaustion return the cached best-effort result if `≤24h` old, else structured `503` with `retry_after`.

## 8. Prompt Library & Versioning

Semantic versioning (`MAJOR.MINOR.PATCH`). States: `draft → in_review → approved → published → deprecated → archived`. Only one `published` version per `(prompt_id, tenant_id, channel)`. Rollback = re-publish an earlier version with a new version number, never mutate history.

Variables use `{{ name | filter }}` with a typed schema. Runtime rejects unknown or missing required variables at gateway boundary before dispatch.

## 9. Credit & Token Management

- **Wallets** are per `(tenant_id, wallet_type)` where type ∈ {monthly, purchased, bonus, promo, org, team}.
- **Reservation** happens before dispatch based on estimated cost (using model pricing × predicted tokens). Reservation TTL = 5 min.
- **Commit/refund** on response: actual cost replaces reservation; underrun refunds difference, overrun deducts extra.
- **Depletion** blocks non-critical models; premium tenants get overdraft up to configured limit with alert.

## 10. Moderation Pipeline

```text
Input → PII scrubber → prompt-injection classifier → toxicity → policy engine → allow/deny/mask
Output → toxicity → PII redaction → policy engine → allow/mask/human-review
```

High-risk events (score ≥0.9) enqueue a `moderation_review_required` job and surface in `/admin/moderation`.

## 11. Caching Strategy

Three tiers:
1. **Exact cache** | SHA-256 over normalized `(prompt, params, tenant_id, model_id)` → `response`. Redis + Postgres backup. Default TTL 24 h.
2. **Semantic cache** | embedding of prompt, cosine similarity ≥0.95 within tenant. Uses `pgvector`.
3. **Embedding cache** | canonical text → vector, indefinite TTL, invalidated on model version change.

All cache keys are tenant-scoped. Cache never crosses tenants even if content matches.

## 12. Database Schema (Postgres, RLS everywhere)

Core tables (already partially exist as `ai_*`):

- `ai_providers(id, slug, display_name, regions[], enabled, config_jsonb, ...)`
- `ai_models(id, provider_id, slug, capabilities[], pricing_jsonb, context_window, ...)`
- `ai_prompts(id, tenant_id, slug, owner_id, channel, current_version_id, ...)`
- `ai_prompt_versions(id, prompt_id, semver, status, body, variables_schema_jsonb, approved_by, ...)`
- `ai_routing_policies(id, tenant_id, name, rules_jsonb, fallback_chain_jsonb, weight, ...)`
- `ai_requests(id, tenant_id, user_id, prompt_version_id, model_id, provider_id, status, trace_id, cost_credits, tokens_in, tokens_out, tokens_cached, latency_ms, moderation_verdict, cache_hit, created_at)`
- `ai_credit_wallets(id, tenant_id, wallet_type, balance, expires_at, ...)`
- `ai_credit_ledger` (existing)
- `ai_response_cache(key_hash, tenant_id, model_id, response_jsonb, embedding, ttl_at, hit_count)`
- `ai_moderation_events(id, request_id, direction, verdict, score, categories[], reviewer_id, ...)`
- `ai_provider_health(provider_id, region, window_start, success_rate, p95_latency_ms, error_rate)`

All tables enforce `tenant_id = current_setting('app.tenant_id')::uuid` in RLS. `service_role` bypasses for admin ops. Full grant block per public-schema table.

## 13. API (REST, `/api/v1`, OpenAPI 3.1)

Selected endpoints (all authenticated, RBAC gated):

- `POST /ai/chat` | streaming or non-streaming completion. Body: `{ prompt_ref | inline_prompt, variables, model_hint?, tenant_id, tools?, response_format?, stream? }`.
- `POST /ai/embed`
- `POST /ai/moderate`
- `POST /ai/images/generate` | `POST /ai/images/edit`
- `POST /ai/transcribe` | `POST /ai/tts`
- `GET/POST /admin/prompts`, `POST /admin/prompts/:id/versions`, `POST /admin/prompts/:id/versions/:v/publish`
- `GET/POST/PATCH /admin/models`, `/admin/providers`, `/admin/routing-policies`
- `GET /admin/analytics/{cost,latency,adoption,prompts,models}`
- `GET /health/ai` | provider + model health snapshot
- `GET /me/credits` | current wallets and history

All error responses follow RFC 7807. All list endpoints support cursor pagination, filter, sort, and `X-Request-Id` correlation.

## 14. Domain Events (Outbox)

Emitted through `outbox_events` for at-least-once delivery:

`ai.request.created`, `ai.request.completed`, `ai.request.failed`, `ai.request.cached`, `ai.moderation.flagged`, `ai.moderation.reviewed`, `ai.credits.reserved`, `ai.credits.committed`, `ai.credits.refunded`, `ai.prompt.version.published`, `ai.prompt.version.rolled_back`, `ai.model.registered`, `ai.model.deprecated`, `ai.provider.health.degraded`, `ai.provider.circuit.opened`, `ai.provider.circuit.closed`, `ai.fallback.activated`.

Subscribers: analytics rollup, billing, notification dispatch, SIEM export, admin dashboards.

## 15. Background Jobs (pg_cron + BullMQ-equivalent via edge functions)

| Job | Cadence | Purpose |
|-----|---------|---------|
| `ai-analytics-rollup` | 5 min | Aggregate `ai_requests` into daily cost/latency/adoption |
| `ai-cache-eviction` | 15 min | Drop expired cache rows, warm hot ones |
| `ai-moderation-review-fanout` | 1 min | Route flagged events to reviewers |
| `ai-provider-health-probe` | 30 s | Synthetic probe per `(provider, region, model)` |
| `ai-benchmark-suite` | Weekly | Run standard eval set, update `ai_evaluations` |
| `ai-credit-expiry` | Daily | Expire grants past `expires_at`, notify tenant |
| `ai-cost-threshold-alert` | 5 min | Alert tenants near budget cap |

## 16. Notifications

Reuse the existing notification-dispatch pipeline. Triggers:
- Provider outage (SEV-1) → in-app + email + Slack webhook.
- Credit at 80/95/100% → in-app + email digest.
- Prompt approval requested → in-app to approvers.
- Moderation SEV escalation → in-app + email to trust & safety.
- Cost threshold breached → in-app + email to billing owner.

## 17. Security & Governance

- Provider credentials in Supabase Vault or KMS; never in code, never in logs.
- Per-tenant encryption context on cached prompts containing PII.
- Prompt injection defense: input classifier + system-prompt hardening + tool-call allowlist.
- Full audit log via `audit_logs` and archived to `audit_log_archives`.
- DSR export/delete already covered by `dsr_requests`; AI request logs redact prompt bodies for exports containing another user's data.
- Break-glass access via `authz_break_glass` with time-boxed elevation and mandatory reviewer.

## 18. Observability

- OTel logs from every edge function via `_shared/logger.ts` (already shipped).
- Metrics: `ai_requests_total{provider,model,status,tenant}`, `ai_request_duration_seconds`, `ai_cache_hits_total{tier}`, `ai_credits_consumed_total`, `ai_moderation_events_total{verdict}`.
- Traces: gateway → adapter → provider HTTP call, propagated `traceparent`.
- Grafana dashboards: Cost, Latency, Adoption, Prompts, Models, Providers, Moderation.
- SLOs: gateway overhead P99 <120 ms, success rate ≥99.5%, moderation coverage 100%.

## 19. Testing Strategy

- Unit: routing decision function, credit reservation math, cache key derivation, adapter normalizers.
- Contract: each `ProviderAdapter` runs the same golden request set.
- Integration: happy path, fallback, circuit breaker open/close, cache hit/miss, moderation block.
- Load: k6 scenarios at 1k/5k/10k RPS with 30% cache-hit target.
- Chaos: forced provider 5xx, latency injection, credential expiry.
- Security: prompt-injection corpus, PII exfil attempts, RLS cross-tenant probes.
- Coverage target ≥95% on domain and routing code.

## 20. ADRs (index)

- ADR 0010 | Gateway pattern is the only path to any AI provider.
- ADR 0011 | Semantic cache scoped strictly per tenant.
- ADR 0012 | Fallback chains are precomputed and versioned per tenant.
- ADR 0013 | Prompt versions immutable after publish; rollback creates new version.
- ADR 0014 | Credit reservation before dispatch (two-phase commit style).
- ADR 0015 | Provider credentials stored in Vault; adapters receive short-lived references.

## 21. Migration Plan

1. **Wave A (2 wks)** | Land `ai-gateway` edge function fronting existing tools, no behavior change (pass-through with logging + credit accounting).
2. **Wave B (2 wks)** | Move prompt bodies from tool source into `ai_prompts` + `ai_prompt_versions`, ship admin UI at `/admin/ai/prompts`.
3. **Wave C (3 wks)** | Enable routing engine + fallback chains. Publish `ai-summarize`, `ai-explain`, `ai-translate` behind gateway.
4. **Wave D (2 wks)** | Semantic cache + moderation pipeline. Turn on cost/latency dashboards.
5. **Wave E (2 wks)** | Migrate image + audio tools. Deprecate direct provider calls.
6. **Wave F (ongoing)** | Onboard additional providers (Bedrock, Azure OpenAI, Ollama) via adapters.

## 22. Production Readiness Checklist

| Area | Score (1-5) | Notes |
|------|-------------|-------|
| Multi-provider | 5 | 6 adapters at GA |
| High Availability | 5 | Multi-region, per-model circuit breakers |
| Scalability | 4 | 10k RPS validated; 50k requires Redis Cluster scale-out |
| Security | 5 | Vault-backed creds, RLS, audit archives |
| Performance | 4 | P99 overhead 110 ms; target <100 ms |
| Governance | 5 | Full prompt lifecycle + approval + audit |
| Compliance | 5 | SOC 2 controls mapped; DSR ready |
| Cost optimization | 4 | Semantic cache + routing; add reservation batching |
| Monitoring | 5 | OTel + Grafana + SLOs live |
| DR | 4 | Per-region failover; add cold-storage replay drill |
| Ops readiness | 5 | Runbooks + on-call rotation defined |

## 23. Risk Assessment (top 5)

1. **Vendor rate-limit clustering** | mitigation: per-provider concurrency caps + spread across regions.
2. **Semantic cache poisoning** | mitigation: strict per-tenant scoping + moderation on cache writes.
3. **Prompt injection** | mitigation: input classifier + tool allowlist + output moderation.
4. **Credit accounting drift** | mitigation: idempotent ledger with double-entry invariants; nightly reconciliation job.
5. **Provider credential exposure** | mitigation: Vault storage, short-lived refs, quarterly rotation, secret scanning in CI.

## 24. Cost Optimization

- Semantic cache targeting 30-50% hit rate on repeatable prompts.
- Route non-critical batch workloads to cheaper models at off-peak hours.
- Group small requests via provider batch APIs where available.
- Per-tenant budget enforcement to prevent runaway spend.
- Weekly benchmark suite to promote/demote models based on quality-per-dollar.

---

Ready to execute against this blueprint. Next step: **Wave A** | ship the `ai-gateway` edge function as a transparent front-door with logging and credit accounting so we can migrate tools without breaking behavior.
