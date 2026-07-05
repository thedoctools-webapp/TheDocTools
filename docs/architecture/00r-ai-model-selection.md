# 00r. AI Model Selection Engine

Owner: Principal Architecture | Platform Foundations
Audience: Senior engineers, tech leads, ML/platform teams, security
Horizon: 2026 → 2030
Status: Design-only. No runtime code shipped until Phase 1 is scheduled. Architecture is production-ready; implementation is deferred.
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Lovable AI Gateway (primary provider) | Future: Redis, queue workers, event bus, vector DB, object storage, Kubernetes
Related modules: [00n Module Architecture](./00n-module-architecture.md), [00p Dynamic Form Builder](./00p-dynamic-form-builder.md), [00q Content Template Builder](./00q-content-template-builder.md), [02 RBAC](./02-rbac.md), [07 Billing](./07-billing.md), [11 Audit](./11-audit.md), [15 AI](./15-ai.md), [17 Observability](./17-observability.md)

---

## 1. AI Model Selection Overview

### 1.1 Purpose
The AI Model Selection Engine (AIMS) is the platform's single seam between business modules and any AI provider. Every AI call - present or future - passes through AIMS, which chooses a provider, a model, and a route based on capability, policy, cost, latency, health, and region. Business code never names a vendor.

### 1.2 Business value
- **Vendor independence**: swap OpenAI for Gemini for Anthropic without touching a single feature module.
- **Cost control**: enforce budgets and per-user/per-team quotas from one place; forecast spend.
- **Compliance readiness**: data-residency, PII redaction, and audit trails centralized - required for SOC 2, HIPAA-lite, and EU tenants.
- **Time-to-market for AI features**: new AI use cases (writing, OCR, translation, agents) plug into an existing rail rather than each carrying its own vendor integration.

### 1.3 Technical value
- One abstraction, one telemetry pipeline, one failure semantics for every AI call.
- Deterministic testability: business code depends on interfaces, not SDKs; tests use fakes.
- Progressive rollout: canaries, shadow traffic, and A/B routing become policy changes, not code changes.

### 1.4 Why provider abstraction
Vendor APIs churn (params, limits, schemas), pricing shifts monthly, availability regionalizes. Coupling business logic to a vendor SDK produces (a) rewrites on every migration, (b) inconsistent error handling, (c) shadow spend, and (d) lock-in leverage against the business. AIMS internalizes vendor volatility so features stay stable.

### 1.5 Future scalability
Design targets 10M+ requests/day, 20+ providers, 200+ models, multi-region, and agent workloads with fan-out. Storage and control-plane are Postgres today, extractable to a dedicated service (Go/Rust) when RPS demands it - no schema break required.

### 1.6 Vendor independence
Guaranteed by: (i) narrow capability interfaces, (ii) provider adapters isolated behind them, (iii) a model registry as the only source of truth, (iv) contract tests per adapter, and (v) lint rules banning direct SDK imports outside `modules/ai-gateway/adapters/`.

---

## 2. Overall Architecture

### 2.1 Layered flow
```text
[Feature module]                       (never names a vendor)
      │  ai.chat({ capability:"chat.summarize", input, policy })
      ▼
[AIMS Client SDK] ─► [Auth/RBAC] ─► [Policy Engine] ─► [Router]
                                                          │
                                          ┌───────────────┼───────────────┐
                                          ▼               ▼               ▼
                                    [Model Registry] [Health Store]  [Cost/Quota]
                                                          │
                                                          ▼
                                                   [Provider Adapter]
                                                          │
                                                          ▼
                                                   [External Provider]
                                                          │
                                          ┌───────────────┴───────────────┐
                                          ▼                               ▼
                                    [Response Normalizer]         [Telemetry Bus]
                                          │                               │
                                          ▼                               ▼
                                       Caller                Usage / Audit / Metrics
```

### 2.2 Integrations
| Surface | Integration |
|---|---|
| Frontend | Thin `useAi()` hook (React) posts intents to backend; never holds provider keys; renders streams via SSE/UI-message stream |
| Backend | Edge Functions expose `/ai/*` routes; business services call the AIMS Client SDK (same-process TS module) rather than provider SDKs |
| REST APIs | `/ai/invoke`, `/ai/models`, `/ai/providers`, `/ai/usage`, `/ai/health`; PostgREST for read-only registry/usage where safe |
| Auth (Supabase Auth) | Every AIMS call carries a validated JWT; anonymous never |
| Authorization (02) | Permission slugs `ai.invoke.<capability>`, `ai.admin.registry`, `ai.admin.policy`, `ai.view.usage` |
| Billing (07) | AIMS emits `usage_records` (tokens, images, seconds, credits) tagged by workspace/tenant; billing rolls into invoices |
| Analytics (06) | Aggregates request volume, model mix, cost trends |
| Logging | Structured request/response logs with prompt hashes (not raw prompts, unless retention policy allows) |
| Monitoring (17) | Prometheus-shaped metrics; OpenTelemetry traces span client → adapter → provider |
| Settings (12) | Tenant/workspace-level policy overrides, model allow/deny lists, budget caps |
| Future Workflow Engine | Workflow steps invoke AIMS via typed step-nodes with capability + policy |
| Future Marketplace (14) | Third-party AI apps consume AIMS via public API keys + scopes; never see provider keys |

---

## 3. AI Provider Abstraction Layer

### 3.1 Design pattern stack
- **Strategy**: `SelectionStrategy` (default, cost, latency, quality, region, policy) chooses which model to route to.
- **Adapter**: one adapter per provider (`OpenAIAdapter`, `GeminiAdapter`, `AnthropicAdapter`, `LovableGatewayAdapter`, …), each implementing capability interfaces.
- **Registry**: `ModelRegistry` and `ProviderRegistry` load metadata from Postgres, hot-reloaded via LISTEN/NOTIFY.
- **Factory**: `AdapterFactory.get(providerId)` returns a fresh adapter instance per request (per-request closures for run ids, per §sdk rules).
- **Service Locator**: `AiGateway.chat()`, `AiGateway.embed()`, `AiGateway.image()` are the only public entry points for business code.
- **Dependency Injection**: adapters receive `{ secretProvider, telemetry, httpFetch }` at construction; no globals.

### 3.2 Capability interfaces (illustrative)
```text
interface ChatProvider   { chat(req): AsyncIterable<ChatDelta> | ChatResponse }
interface EmbeddingProvider { embed(req): EmbeddingResponse }
interface ImageProvider  { generate(req) / edit(req) }
interface SpeechToText   { transcribe(req) }
interface TextToSpeech   { synthesize(req) }
interface VisionProvider { analyze(req) }
interface ToolCallingProvider extends ChatProvider { supportsTools: true }
```
Adapters implement whichever interfaces the provider supports; the registry advertises the union.

### 3.3 Rules
- Business code depends **only** on `AiGateway` + capability request/response DTOs.
- Vendor SDK imports live **only** in `modules/ai-gateway/adapters/<provider>/`. ESLint boundary rule enforces it.
- Adapters are stateless between requests; run ids and header capture use per-request closures (see the Lovable AI Gateway pattern for reference).

---

## 4. Supported Providers

Design supports (adapter roadmap - no code today):

| Provider | Notes |
|---|---|
| **Lovable AI Gateway** (default) | Primary path today; covers most models through one adapter, one key, one telemetry surface |
| OpenAI | Direct if a tenant supplies its own key or Lovable AI is bypassed |
| Google Gemini | Direct or via Lovable AI Gateway |
| Anthropic Claude | Direct for enterprise tenants; otherwise via gateway |
| OpenRouter | Umbrella router; useful for exotic/long-tail models |
| Groq | Latency-optimized inference; capability = ultra-low-latency chat |
| Cohere | Embeddings + rerank workloads |
| DeepSeek | Cost-optimized reasoning/coding |
| Mistral | EU-resident inference option |
| Azure OpenAI | Enterprise/tenants needing Azure data boundary + BAA |
| AWS Bedrock | Enterprise/tenants on AWS with SCP-bound models |
| Local LLMs (Ollama/vLLM) | On-prem/self-hosted for regulated tenants |

### 4.1 Adding a provider (zero core changes)
1. Create `adapters/<provider>/` implementing relevant capability interfaces.
2. Register in `providers` + `models` tables (migration or admin UI).
3. Store credentials via Lovable Cloud secrets or tenant-scoped BYOK vault (module 07 policy).
4. Add contract tests (see §14 test taxonomy).
5. Flag on via feature flag; ship shadow traffic before promoting.

No business module recompiles.

---

## 5. Model Registry

Source of truth for every model addressable by AIMS.

### 5.1 Table shape (illustrative)
| Field | Type | Purpose |
|---|---|---|
| `id` | uuid PK | Stable internal id |
| `model_key` | text UNIQUE | Vendor-qualified id, e.g. `google/gemini-3-flash-preview` |
| `provider_id` | uuid FK → providers | Which adapter serves it |
| `display_name` | text | UI |
| `capabilities` | text[] | e.g. `{chat, vision, tools, json}` |
| `modalities_in` | text[] | `{text,image,audio,video}` |
| `modalities_out` | text[] | `{text,image,audio}` |
| `context_window_tokens` | int | Hard cap |
| `max_output_tokens` | int | Provider-declared |
| `pricing_input_per_1k` | numeric(12,6) | USD or credits per 1k input tokens (or per image/second) |
| `pricing_output_per_1k` | numeric(12,6) | Same |
| `pricing_unit` | enum | `token`, `image`, `second`, `request` |
| `availability_regions` | text[] | e.g. `{us,eu,apac}` |
| `latency_p50_ms` | int | Rolling metric snapshot |
| `latency_p95_ms` | int | Rolling metric snapshot |
| `quality_score` | numeric(4,3) | Composite (see §6) |
| `status` | enum | `preview`, `ga`, `deprecated`, `retired` |
| `version` | text | SemVer or vendor version tag |
| `sunset_at` | timestamptz nullable | When the vendor retires it |
| `supports_streaming` | bool | |
| `supports_tools` | bool | |
| `supports_json_schema` | bool | |
| `notes` | text | Human notes |
| `metadata` | jsonb | Free-form extensions |

Companion tables: `providers`, `model_aliases` (e.g. `chat.default → provider/model`), `model_capabilities` (normalized for indexed queries), `model_regions`.

### 5.2 Field intent
- **capabilities/modalities**: what the router filters on before ranking.
- **context_window / max_output**: hard preconditions; requests exceeding get downshifted or rejected before spending money.
- **pricing_***: cost estimator input (§12).
- **latency_p50/95**: refreshed nightly + rolling from telemetry; latency strategy input.
- **quality_score**: composite of task benchmarks + human eval; owned by ML/platform, not marketing.
- **status/version/sunset_at**: lifecycle (§9).
- **regions**: data-residency filter for tenants with residency policies.

Registry rows change with metadata; **model behavior itself is immutable** - upgrades are new rows.

---

## 6. Model Selection Strategies

`select(request, policy, registry, health) → (provider, model, route)`.

| Strategy | Rule | Use case |
|---|---|---|
| **Default** | Resolve alias `<capability>.default` (e.g. `chat.default → google/gemini-3-flash-preview`) | Most calls |
| **Manual** | Caller passes `model_key` explicitly (allowed only if permission `ai.select.manual`) | Admin tools, evals |
| **Automatic (capability)** | Filter registry by required capabilities + modalities; rank by policy | General |
| **Task-based** | Map task label (`summarize`, `translate`, `codegen`) → curated shortlist | Content templates, workflows |
| **Cost-based** | Rank by `pricing_*` given estimated token count | Budget-constrained tenants |
| **Latency-based** | Rank by `latency_p95_ms`, then cost | Interactive UX (chat first-token) |
| **Quality-based** | Rank by `quality_score`, then cost | Reports, legal drafting |
| **Region-based** | Filter by `availability_regions ∋ tenant.region`; hard requirement for EU tenants | Data residency |
| **Enterprise policy** | Tenant policy pins provider/model list, forbids others | Regulated tenants (BAA, SCP) |

Strategies compose: policy sets **filters** (residency, allow-list, budget cap), request specifies **objective** (latency/cost/quality), router ranks the candidate set.

Ties broken by health score, then by provider diversity (avoid concentrating traffic on one adapter).

---

## 7. Capability Mapping

Capabilities are the vocabulary business code speaks. Each capability declares required interfaces + defaults.

| Capability slug | Interface(s) | Notes |
|---|---|---|
| `text.generate` | ChatProvider | One-shot, non-conversational |
| `chat` | ChatProvider | Multi-turn; may need `tools` |
| `chat.summarize` | ChatProvider | Task-tuned default |
| `translation` | ChatProvider | Task label, may prefer specialized models |
| `image.generate` | ImageProvider | |
| `image.edit` | ImageProvider | Requires input image |
| `ocr` | VisionProvider + ChatProvider (LLM-OCR) or dedicated OCR | Prefer specialized when available |
| `speech.transcribe` | SpeechToText | |
| `speech.synthesize` | TextToSpeech | |
| `embeddings` | EmbeddingProvider | Dimension recorded per model |
| `code.generate` | ChatProvider with `tools` optional | |
| `vision.analyze` | VisionProvider | |
| `function.call` | ToolCallingProvider | |
| `structured.json` | ChatProvider with `supports_json_schema` | Enforced schema when supported |
| `agent.run` (future) | ChatProvider + tools + memory adapter | Reserved slug, see §21 |

Capabilities map to filters (`registry.capabilities ⊇ required`) plus defaults (task-tuned aliases).

---

## 8. Configuration Management

Layered, deterministic, precedence high-to-low:

1. Request-level `policy` overrides (rare, permissioned).
2. Workspace policy (module 12 settings).
3. Tenant policy (module 16).
4. Environment overrides (staging/prod).
5. Global defaults (`ai_defaults` table).
6. Registry defaults per capability.

### 8.1 Fields
- Default provider preference order (fallback chain).
- Default model per capability (alias).
- Feature flags per capability + provider (e.g. `ai.agent.run` off in prod).
- Rate limits (RPS, tokens/min) per user / workspace / tenant / provider.
- Timeouts (connect, read, total) per capability.
- Retry policy (attempts, base delay, jitter, backoff cap).
- Fallback policy (allowed alternates, degrade-order).
- Data-handling policy (redact PII, disable prompt logging, retention days).
- Budget caps (daily/monthly, hard/soft).

Config is versioned and audited (module 11); changes propagate via LISTEN/NOTIFY to warm caches.

---

## 9. Model Versioning

- Registry rows are immutable in behavior; metadata (pricing, latency snapshots) is mutable.
- Upgrades = new row with new `model_key` (e.g. `provider/model@v2`); alias flip performs the switch.
- **Deprecation** state warns callers via response headers (`X-AI-Deprecated-Model: true`, `X-AI-Sunset-At`) and dashboards.
- **Rollback** = flip alias back; because behavior is stored per row, historical calls are reproducible.
- **Compatibility**: capability interfaces are additive-only across minor versions; breaking changes require major bump (`v2` interface) and dual-run window.
- **Migration** playbook: canary 5% → 25% → 50% → 100%; success gates on error rate, latency p95 delta, cost delta, quality eval score.

Every alias flip is an audit event with actor, diff, and rollout plan.

---

## 10. Routing Engine

Given `(request, candidates, policy)`:

1. **Preconditions**: token/context fit, modality match, region allowed, budget available, quota available.
2. **Provider selection**: rank via active strategy; secondary sort by health score.
3. **Load balancing**: weighted RR across healthy candidates within same tier (avoid single-provider concentration).
4. **Fallback**: on retryable failure (5xx, 429, timeout) fall through the ordered chain; each hop re-evaluates budget.
5. **Retry**: exponential backoff + full jitter, capped attempts (default 3), only on **retryable** categories (429, 5xx, network). 4xx (except 429) is terminal - fix the request, don't loop.
6. **Circuit breaker**: per (provider, model, region) with half-open probes; opens on error-rate or latency SLO breach; forces route to next-best.
7. **Health-based routing**: rolling health score = f(success rate, p95 latency, timeout rate, 429 rate) computed per minute.
8. **Cost optimization**: within objective satisfaction (e.g. p95 ≤ 1.5s), pick cheapest; cost budgeter can veto if daily cap approaches.

Idempotency: mutation-adjacent AI calls (image generation persisted to storage, agent tool executions) accept `Idempotency-Key`; the router de-dupes.

---

## 11. Security

- **API keys**: never in client bundles, never in `VITE_*`, never in git. Provider keys live in Lovable Cloud Secrets; tenant BYOK keys live in an encrypted `tenant_secrets` table (envelope encryption; DEK per tenant, KEK in KMS).
- **Secrets management**: rotation runbook per provider; automatic rotation of `LOVABLE_API_KEY` via platform tool; per-tenant BYOK rotation self-service.
- **Encryption**: TLS in transit; AES-256-GCM at rest for secrets; storage buckets private by default.
- **RBAC** (module 02): `ai.invoke.<capability>`, `ai.select.manual`, `ai.admin.registry`, `ai.admin.policy`, `ai.view.usage`, `ai.export.logs`, `ai.byok.manage`.
- **Audit logs** (module 11): every registry/policy/alias change; every admin override; every BYOK access.
- **Prompt sanitization**: server-side profile per capability (strip control chars, cap length, reject known jailbreak signatures at policy tier only for regulated tenants), output sanitization for HTML/MD sinks.
- **Data privacy**: per-tenant flag `prompt_logging: none | hashed | full`; default `hashed` (SHA-256 of prompt + salt) so ops can correlate without storing content.
- **OWASP LLM Top-10 alignment**: prompt-injection defense (system-prompt hardening, tool allowlist), insecure output handling (sanitize before rendering), training-data poisoning (no user data returns to vendor training - contract requirement), model DoS (rate limits, token caps), supply-chain (pinned adapter versions), sensitive data disclosure (PII redaction), insecure plugin design (tool schemas strict, no shell), excessive agency (agent tools opt-in + `needsApproval`), overreliance (UI disclaimers), model theft (n/a for hosted-only).

---

## 12. Cost Management

- **Token tracking**: adapters normalize `{input_tokens, output_tokens, reasoning_tokens?}` on every response; providers that omit counts get server-side estimates (tokenizer per model).
- **Usage tracking**: `ai_usage_records(user_id, workspace_id, tenant_id, provider_id, model_id, capability, tokens_in, tokens_out, units, unit_type, cost_credits, cost_usd, latency_ms, ts, run_id, correlation_id)`.
- **Per-user / per-team / per-tenant** rollups via nightly aggregates + hourly rolling for live budgets.
- **Per-provider costs** dashboard for FinOps.
- **Budgets**: soft (warn) and hard (deny) at user/workspace/tenant + per-capability sub-budgets.
- **Limits**: RPS, tokens/min, images/day, seconds/day of STT/TTS.
- **Alerts**: 50/80/100% budget thresholds; anomaly detection on p95 cost spikes.
- **Forecasting**: 30-day rolling projection using EMA + seasonality; surfaces "on track to exceed by $X" per tenant.
- **Billing integration** (module 07): usage records feed `usage_records` → invoices; enterprise plans get pooled quotas.

---

## 13. Monitoring

Metrics (module 17 conventions):

- `ai.request{provider,model,capability,tenant,status}` counter.
- `ai.latency{provider,model,capability}` histogram (queue, provider, total).
- `ai.tokens{provider,model,direction}` counter.
- `ai.cost_credits{provider,model,tenant}` counter.
- `ai.retries{provider,model,reason}` counter.
- `ai.circuit{provider,model,state}` gauge.
- `ai.health_score{provider,model,region}` gauge.
- `ai.queue.depth{capability}` gauge (when async workers introduced).

Dashboards: provider availability heatmap, latency SLO burn, cost by tenant, error taxonomy, model-mix over time. Alerts: SLO burn > 2x, circuit opens > N/hour, budget breach, sudden model-mix shift, 4xx spike.

---

## 14. Logging & Auditing

Layered log streams:

- **Request logs**: correlation_id, run_id, capability, provider, model, tokens (est.), user/workspace/tenant, latency, status. Prompt/response stored per `prompt_logging` policy (none/hashed/full). Full retention default 30 days, tenant-configurable.
- **Response metadata**: model version, region, cache-hit, stream vs non-stream, fallback path, retries, circuit state on entry.
- **Provider logs**: raw HTTP status, provider `X-Request-Id`, upstream `X-Lovable-AIG-*` headers, response headers of note.
- **Error logs**: structured category (`rate_limited`, `credits_exhausted`, `bad_request`, `upstream_5xx`, `timeout`, `circuit_open`, `budget_denied`, `policy_denied`), remediation hint.
- **Security logs**: BYOK access, policy changes, override attempts, permission denials.
- **Audit logs** (module 11): every admin action on registry/aliases/policies/budgets.
- **Cost logs**: per-request cost calc inputs (unit price, unit count) for reproducibility during billing disputes.

All logs are shippable to a tenant's SIEM (webhook/S3) for enterprise.

Contract tests per adapter verify: correct status categorization, correct token accounting, correct header propagation, correct redaction.

---

## 15. APIs

Server-only unless noted. All list endpoints cursor-paginated. Mutations accept `Idempotency-Key`.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| POST | `/ai/invoke` | Unified invoke (capability in body) | `ai.invoke.<capability>` |
| POST | `/ai/chat` | Chat stream (SSE) | `ai.invoke.chat` |
| POST | `/ai/embed` | Embeddings | `ai.invoke.embeddings` |
| POST | `/ai/image` | Image generate/edit | `ai.invoke.image.*` |
| POST | `/ai/stt`, `/ai/tts` | Speech | scoped |
| GET | `/ai/models` | Registry (filtered by permission + policy) | `ai.view.registry` |
| GET | `/ai/providers` | Provider list + health | `ai.view.registry` |
| POST | `/ai/models`, PATCH `/ai/models/:id` | Admin registry | `ai.admin.registry` |
| POST | `/ai/aliases` | Admin alias flip | `ai.admin.registry` |
| GET | `/ai/health` | Health snapshot | `ai.view.registry` |
| GET | `/ai/usage?scope=user|workspace|tenant&from=&to=` | Usage rollups | `ai.view.usage` |
| GET | `/ai/analytics/*` | Dashboards feed | `ai.view.usage` |
| GET/PATCH | `/ai/config` | Policy read/write | `ai.admin.policy` |
| POST | `/ai/select/dry-run` | Return chosen route without calling provider (debug) | `ai.admin.policy` |
| Future | `/public/ai/*` | Marketplace-facing, scoped API keys (module 14) | scope-based |

Client SDK (`@app/ai-sdk`) wraps the above with typed capability functions.

---

## 16. Performance Optimization

- **Caching**: (a) response cache for deterministic capabilities (embeddings by content hash; safe TTL); (b) prompt+params hash cache with per-tenant opt-in for chat; (c) registry cache in-process + Redis (when introduced), invalidated via LISTEN/NOTIFY.
- **Connection pooling**: keep-alive HTTP agents per provider adapter; per-host concurrency caps.
- **Streaming**: default for chat capabilities; UI-message stream forwarded end-to-end; first-token latency is the primary UX metric.
- **Compression**: `Accept-Encoding: gzip, br` upstream where supported; brotli on egress.
- **Retry optimization**: retry only on retryable categories; backoff = `base * 2^n + jitter`, capped; no auto-retry on 400.
- **Parallel requests**: capability-aware fan-out for agent tools/embeddings batches with a global semaphore per provider to respect vendor RPS.
- **Timeout management**: per-capability `(connect, read, total)`; server-side cancellation propagates to provider via `AbortController`.

Targets: chat first-token p95 ≤ 1.2s (interactive), embeddings p95 ≤ 400ms/batch of 32, image p95 ≤ 8s (low quality).

---

## 17. Scalability

- **Requests**: designed for 10M+/day; horizontal scale on Edge Functions; heavier workloads move to queue workers.
- **Providers/models**: registry-driven; onboarding is data + one adapter.
- **Regions**: region-aware routing + per-region Postgres read replicas for registry/usage; write-region for policy/audit.
- **Enterprise customers**: per-tenant policy, quotas, BYOK, SSO-scoped audit.
- **Marketplace (14)**: scoped API keys, per-app rate limits, revenue share on AI usage.
- **Workflow Engine**: AIMS is a workflow node; long calls run on queue workers with resumable streams.
- **Agents**: agent runs orchestrate multiple AIMS calls under one `run_id`; step budgets enforced.
- **Microservices migration**: control-plane and data-plane are cleanly split - AIMS runtime can be extracted to a dedicated service (Deno/Node → Go/Rust) without schema break; adapters can move to sidecars per provider for isolation.

---

## 18. Common Anti-Patterns

| Anti-pattern | Why it hurts | Mitigation in this design |
|---|---|---|
| Vendor lock-in | Rewrites on migration; pricing leverage | Capability interfaces + adapters + registry |
| Hardcoded models in features | Registry drift; can't upgrade | Aliases + capability + policy |
| No fallback | Vendor blip = feature outage | Ordered fallback chain + circuit breaker |
| No versioning | Silent behavior change; broken evals | Immutable-behavior rows + alias flips + audit |
| Poor cost tracking | Surprise invoices; unbillable enterprise usage | Normalized usage records + rollups + budgets |
| No monitoring | Blind to regressions | Metrics + SLOs + health-based routing |
| No retry logic | Transient 5xx surface to users | Categorized retries with backoff + jitter |
| No abstraction | Every feature ships its own SDK; inconsistent error/telemetry | Single `AiGateway` seam + lint boundary |
| Client-side provider keys | Instant credential leak | Server-only; RBAC on invoke |
| Free-form model strings from users | Prompt injection into routing | Whitelist + `ai.select.manual` permission |
| Storing raw prompts by default | GDPR/PII risk | Default `hashed` retention; opt-in `full` |
| Uncapped agent loops | Runaway spend | Step budget + token budget + tool `needsApproval` |

---

## 19. Enterprise Best Practices

- **Architecture**: keep the router pure; adapters stateless; registry the single source of truth; policies declarative.
- **Security**: server-only keys; envelope-encrypted BYOK; audit every admin change; sanitize inputs and outputs; default-deny policies.
- **Performance**: publish-time compile of policies to fast lookup tables; stream by default; cache what's safe.
- **Reliability**: SLOs per capability; circuit breakers; error budgets; runbooks per provider failure mode; game-days quarterly.
- **Scalability**: separate control-plane from data-plane so runtime can be extracted; region-scoped routing.
- **Maintainability**: contract tests per adapter; capability interfaces additive-only; deprecation windows enforced.
- **Developer experience**: one `AiGateway` API; typed capabilities; `dry-run` endpoint returns chosen route without spend; local fakes for tests; a `whyRouted` debug flag returns the decision trace.
- **Operational excellence**: audit + metrics + budgets from day one; every provider onboarded with a rollback plan and canary; on-call runbook per capability.

---

## 20. Implementation Roadmap

| Phase | Objectives | Deliverables | Dependencies | Priority | Complexity |
|---|---|---|---|---|---|
| 0. Placeholder module | Reserve `modules/ai-gateway/` folder, lint boundary, capability DTOs (types only, no runtime) | Module manifest stub, TS types, ADRs | 00n Module Architecture | P0 | S |
| 1. Registry + Policy + Adapter for Lovable AI Gateway | Registry tables, policy tables, one adapter, chat + embeddings capabilities | Migrations (GRANT + RLS + policies), adapter, `AiGateway.chat`, `.embed`, `/ai/invoke` | Modules 02, 12 | P0 | M |
| 2. Selection strategies + policy engine | Default, task-based, cost, latency, region strategies; alias flips | Router, dry-run endpoint | Phase 1 | P0 | M |
| 3. Cost + usage + budgets | Usage records, budgets, alerts, billing integration | `ai_usage_records`, rollups, budget denials | Modules 07, 11 | P0 | M |
| 4. Monitoring + logging + auditing | Metrics, dashboards, structured logs, audit events | OTel spans, Grafana dashboards, alert rules | Modules 11, 17 | P0 | M |
| 5. Fallback + retry + circuit breaker | Ordered chains, backoff, circuit per (provider,model,region) | Router upgrade | Phase 2 | P1 | M |
| 6. Second adapter (OpenAI or Gemini direct) | Prove abstraction; add contract tests | Adapter, contract test harness | Phase 1 | P1 | M |
| 7. Image + STT + TTS capabilities | Extend interfaces + adapters | Capability endpoints | Phase 6 | P1 | M |
| 8. Streaming + performance | SSE/UI-message streams, connection pools, timeouts, brotli | Streaming router, perf tests | Phase 2 | P1 | M |
| 9. BYOK + enterprise policy | Tenant secrets vault, policy pinning, residency filters | Vault, policy UI | Modules 16, 07 | P2 | L |
| 10. Vision + function calling + structured JSON | Capability slugs, adapter flags, schema strictness | Extended capabilities | Phase 6 | P2 | M |
| 11. Async + queue + resumable streams | Long calls (image, transcription) via workers | Job queue, resumable stream support | Future infra | P2 | L |
| 12. Marketplace public API | Scoped API keys, per-app rate limits, revenue share | Public `/public/ai/*`, scopes | Modules 14, 07 | P3 | M |
| 13. Agents + tool calling + memory | Agent orchestration, tool registry, step/budget limits | Agent runtime | Phase 10 | P3 | L |
| 14. RAG + vector DB adapter | Vector adapter interface, ingest + query, hybrid search | Vector adapter, embeddings pipeline | Future vector DB | P3 | L |
| 15. Self-hosted + fine-tuned models | Adapter for Ollama/vLLM; fine-tune metadata in registry | Local adapter, FT lifecycle | Future infra | P3 | L |
| 16. Multi-region + regional replicas | Region-aware routing, replica reads, write-region control | Region router | Future infra | P3 | L |
| 17. Microservice extraction | Lift runtime to dedicated service | Service, blue/green migration | Phases 4, 8 | P4 | L |

**Validation checklist (every phase)**:
- Migrations include GRANT + RLS + policy in the same file.
- Every capability has: dry-run test, contract test per adapter, cost accounting test, error-taxonomy test.
- Every alias flip is behind a canary + audit event.
- Metrics + logs + audit emitted on every state transition.
- No vendor SDK import outside `modules/ai-gateway/adapters/`.
- No provider key reachable from client bundles.

---

## 21. Future Readiness

- **AI agents**: capability `agent.run` reserved; step budgets, tool registry with `needsApproval`, memory adapter interface. Agent runs correlate all AIMS calls under one `run_id`.
- **Multi-modal**: registry already models `modalities_in/out`; router already filters on them; adapters extend as providers ship native multi-modal endpoints.
- **MCP servers**: MCP client sits above AIMS - MCP tools call AIMS just like any other tool caller; MCP transport is an integration surface, not a provider.
- **Vector databases**: `VectorProvider` interface (upsert, query, hybrid) with adapters (pgvector today, Pinecone/Qdrant/Weaviate later). Embedding capability feeds ingestion pipeline.
- **RAG**: pipeline = retrieve (VectorProvider) → rerank (optional adapter) → generate (ChatProvider). RAG is a workflow composed on top of AIMS, not a new provider surface.
- **Fine-tuned models**: registry supports `parent_model_key`, `fine_tune_id`, `training_dataset_ref`; lifecycle: train → eval → register (preview) → canary → GA → deprecate.
- **Self-hosted**: local adapter (Ollama/vLLM); tenant policy can pin to `deployment='local'` for regulated tenants.
- **Enterprise AI governance**: policy DSL, approval workflow for model onboarding, mandatory evals before GA, data-handling attestations per model.
- **Multi-region deployment**: registry regions + per-region replicas + region-aware routing; write region for control plane; disaster recovery playbook per provider.
- **Future providers**: onboarding is (a) adapter, (b) registry rows, (c) contract tests, (d) canary. No core changes required, ever. That property is the whole point of the design.

---

### Cross-cutting compliance
- Roles never on `profiles`; always via `user_roles` + `has_role()` / `has_permission()`.
- Every `public` table ships explicit `GRANT` + `ENABLE RLS` + policies in the same migration.
- All time UTC (`timestamptz`); monetary values in integer minor units + ISO 4217, credits as integers.
- All mutation endpoints that spend money or persist artifacts accept `Idempotency-Key`.
- All background jobs (health rollups, budget rollups, alias canaries) are re-entrant and record `last_run_at` + `last_error`.
- No provider SDKs, secrets, or model strings in client code - ever.
