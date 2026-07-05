# AI Provider Abstraction Architecture

Owner: Principal Architecture | AI Platform
Audience: Senior engineers, tech leads, security, SRE, MLOps
Horizon: 2026 -> 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase: Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Lovable AI Gateway (default) | Zod validation | Sentry + PostHog | future Redis + queue workers + vector DB

The AI Provider Abstraction Layer is the platform's single seam between business logic and any AI vendor. Every feature (chat, writing, vision, OCR, TTS/STT, embeddings, agents) calls one internal contract; adapters translate to OpenAI, Google, Anthropic, Bedrock, Groq, Mistral, DeepSeek, Ollama, LM Studio, and future providers. This document is the pre-work: the platform is not AI-first today, but every choice below is compatible with adding AI later without refactoring.

Related: `00r-ai-model-selection.md` (routing/registry policies), `ai-sdk-lovable-gateway`, `ai-models-*` catalogs, `connecting-to-ai-models-classic-stack`.

---

## 1. AI Provider Abstraction Overview

### 1.1 Purpose
Give business logic **one stable interface** for AI - `AiGateway.chat(...)`, `.embed(...)`, `.generateImage(...)`, `.transcribe(...)`, `.speak(...)`, `.stream(...)` - regardless of which vendor answers the call.

### 1.2 Business value
- Negotiating leverage: swap providers on price/quality without a code project.
- Regional/compliance flexibility: EU tenants route to EU-hosted models; regulated tenants use Bedrock/Azure; edge tenants use local Ollama.
- Time-to-market: new AI features ship against the contract, not against a vendor SDK.

### 1.3 Technical value
- No vendor SDK imports outside `providers/adapters/`.
- Unified telemetry (tokens, latency, cost, errors) across vendors.
- Deterministic testing via a MockProvider satisfying the same interface.
- Streaming, tool-calling, JSON mode, and multimodal I/O normalized once.

### 1.4 Vendor independence
Business code never references `openai`, `anthropic`, `google`, `bedrock`. It imports `AiGateway`. Vendors are configuration, not code.

### 1.5 Future-proof architecture
Interface designed around **capabilities**, not vendor features: `chat`, `vision`, `embeddings`, `image_gen`, `speech_in`, `speech_out`, `tool_call`, `json_mode`, `agent`. New vendors declare capabilities and slot in.

### 1.6 Enterprise benefits
BYOK (Bring Your Own Key) per tenant, per-tenant model policies, per-tenant regions, per-tenant audit + cost caps, SOC 2 / ISO / HIPAA compatibility via provider selection.

---

## 2. Overall System Architecture

```
+--------------------------------------------------------------------------+
|                              Frontend                                    |
|  Feature UIs (chat, writer, vision, ...) never talk to vendors directly  |
+--------------------------------------------------------------------------+
                     |                                       ^
                     v                                       |
+--------------------------------------------------------------------------+
|                        REST API (edge functions)                         |
|  /ai/chat /ai/embed /ai/image /ai/speech /ai/stream                      |
+--------------------------------------------------------------------------+
                     |
                     v
+--------------------------------------------------------------------------+
|                           AI Gateway Service                             |
|  AuthN/AuthZ | Policy | Router | Provider Selector | Adapter Dispatch    |
|  Streaming Normalizer | Telemetry | Cost + Quota | Circuit Breaker       |
+--------------------------------------------------------------------------+
                     |
                     v
+--------------------------------------------------------------------------+
|                         Provider Abstraction Layer                       |
|  IProvider (interface) | BaseProvider (shared) | Registry + Factory      |
|  Adapters: Lovable Gateway, OpenAI, Google, Anthropic, Azure, Bedrock,   |
|            Groq, Cohere, Mistral, DeepSeek, Ollama, LM Studio, Mock      |
+--------------------------------------------------------------------------+
     |             |                |                |               |
     v             v                v                v               v
+---------+  +-----------+  +--------------+  +----------+  +-----------+
| Postgres|  | Secrets    |  | Cache        |  | Audit    |  | Monitor   |
| (registry,| | vault      |  | (Redis / DB) |  | Logs (11)|  | (Sentry, |
| runs)   |  | (per-tenant)| |              |  |          |  |  PostHog) |
+---------+  +-----------+  +--------------+  +----------+  +-----------+
```

Integrations:
- **Auth (01) / RBAC (02)**: every AI call authenticated + permissioned.
- **Billing (07)**: usage records feed metered billing.
- **Analytics (00u)**: AI events flow into KPI pipeline.
- **Workflow (00s)**: AI actions are workflow steps (guards/actions).
- **Marketplace (14, future)**: plugin-provided providers or agents.
- **Vector DB (future)**: retrieval side of RAG; the gateway calls embeddings; storage lives in the vector module.

---

## 3. Provider Abstraction Layer

Patterns and why:

| Pattern | Where | Why |
|---|---|---|
| **Provider Interface** (`IProvider`) | `providers/interfaces/` | Contract every adapter implements; business code depends on interface only. |
| **Base Provider** (abstract class) | `providers/base/` | Shared plumbing: retries, timeouts, telemetry, error normalization. |
| **Adapter Pattern** | `providers/adapters/<vendor>/` | Translates canonical request/response to/from vendor shape. |
| **Strategy Pattern** | `services/routing/` | Cost/latency/quality/region strategies interchangeable at runtime. |
| **Factory Pattern** | `providers/factory/` | Builds adapter instances with per-tenant config and secrets. |
| **Registry Pattern** | `providers/registry/` | Runtime catalog of providers/models/capabilities/health. |
| **Dependency Injection** | Everywhere | Test with mocks; swap Redis/cache/vault without touching adapters. |

Business rule: no file outside `providers/adapters/*` may import a vendor SDK. Enforced by ESLint boundary rule.

---

## 4. Supported AI Providers

| Provider | Modality highlights | Integration path |
|---|---|---|
| **Lovable AI Gateway** (default) | Chat, embeddings, image, TTS, STT via OpenAI-compatible endpoint | Ship first; covers most use cases without extra keys |
| OpenAI | Chat, image, audio, embeddings, function-calling | Direct HTTPS or via gateway |
| Google Gemini | Multimodal chat, embeddings, image | Direct or via gateway |
| Anthropic Claude | Chat, vision, tool-use | Direct HTTPS |
| OpenRouter | Aggregator: many models via one API | HTTPS |
| Azure OpenAI | OpenAI models on Azure with regional/PII posture | HTTPS with deployment IDs |
| AWS Bedrock | Anthropic/Meta/Cohere/Amazon models | SigV4 signed HTTPS |
| Groq | Ultra-low latency LPU chat | HTTPS |
| Cohere | Chat, embeddings, rerank | HTTPS |
| Mistral | Chat, embeddings | HTTPS |
| DeepSeek | Chat + code models | HTTPS |
| Ollama | Local self-host | HTTPS to tenant-provided base URL |
| LM Studio | Local self-host | HTTPS to tenant-provided base URL |
| Local LLMs (generic) | Any OpenAI-compatible endpoint | HTTPS + custom base URL |
| Mock | Deterministic responses | Testing/dev only |

Adding a new provider = new folder under `providers/adapters/<vendor>/` implementing `IProvider` + `capabilities.json` + registry entry (migration). Zero changes to callers.

---

## 5. Standard Provider Interface

Every adapter implements `IProvider`. Methods (semantics, not code):

| Method | Purpose |
|---|---|
| `init(config)` | Validate config, resolve secrets, warm connections; must be idempotent |
| `authenticate()` | Verify credentials against provider; fast probe |
| `healthCheck()` | Return `{ok, latency_ms, error?}` for the registry |
| `listModels()` | Provider's currently reachable models with capabilities |
| `generateText(req)` | Single-shot completion |
| `chat(req)` | Multi-turn chat (canonical messages) |
| `vision(req)` | Image/document input -> text |
| `imageGenerate(req)` | Text -> image |
| `embeddings(req)` | Vector(s) for text/multimodal input |
| `speechToText(req)` | Audio -> transcript |
| `textToSpeech(req)` | Text -> audio bytes |
| `stream(req)` | Streaming chat/text/audio; returns canonical chunk stream |
| `toolCall(req)` | Chat with tool definitions and tool-result loop |
| `jsonMode(req)` | Structured output enforced by schema (fallback to prompt+parse) |
| `countTokens(input, model)` | Token estimate; may be tokenizer-based or heuristic |
| `estimateCost(usage, model)` | Cost from registry pricing per 1k tokens/units |
| `shutdown()` | Close pools, flush telemetry, drop secrets from memory |

Not every adapter supports every method. Unsupported methods throw `CapabilityUnsupported` and the router selects a fallback provider that does.

---

## 6. Request & Response Contracts

Canonical request (`AiRequest<T>` where `T` = task type):

| Field | Purpose |
|---|---|
| `request_id` | Client-generated UUID (idempotency + correlation) |
| `tenant_id` | Multi-tenant scope |
| `user_id` | Actor (RBAC + audit) |
| `team_id` | Optional |
| `task` | `chat` \| `text` \| `vision` \| `image` \| `embed` \| `stt` \| `tts` \| `agent` |
| `provider?` | Explicit provider (else routed) |
| `model?` | Explicit model (else selected by policy) |
| `messages`/`prompt`/`system` | Task-appropriate payload |
| `attachments` | Signed Storage URLs; typed (image/audio/document) with MIME |
| `params` | `temperature`, `max_tokens`, `top_p`, `stop`, `seed`, `response_format` |
| `tools?` | Tool definitions (name, schema, description) |
| `stream?` | Boolean; if true a stream contract is used |
| `metadata` | Free-form structured hints (locale, feature, correlation_id) |
| `budget?` | `{ max_cost_credits, max_latency_ms }` for routing |
| `region_hint?` | Data-residency preference |
| `schema_version` | Contract version |

Canonical response (`AiResponse`):

| Field | Purpose |
|---|---|
| `response_id` | Server UUID |
| `request_id` | Echo for correlation |
| `provider` / `model` | Actual serving pair (may differ from requested) |
| `content` | Text, structured object, image URLs, audio URL, tool calls |
| `finish_reason` | `stop` \| `length` \| `tool_call` \| `safety` \| `error` \| `cancelled` |
| `usage` | `{ input_tokens, output_tokens, input_units, output_units }` |
| `latency_ms` | Server-observed |
| `cost_credits` | Normalized cost in platform credits |
| `warnings` | Non-fatal notes (truncation, fallback used) |
| `errors` | Typed error envelope |
| `metadata` | Provider request id, region, fallback chain traversed |

Streaming responses emit canonical chunks (`type: text|tool_call|audio|done|error`) regardless of vendor SSE dialect.

---

## 7. Provider Registry

Central runtime catalog (backed by Postgres, cached in memory + Redis):

| Field | Purpose |
|---|---|
| `provider_id` | Stable slug (`openai`, `anthropic`, `bedrock`) |
| `name` | Display name |
| `status` | `active` \| `deprecated` \| `disabled` \| `experimental` |
| `priority` | Router tiebreak for equal-fit providers |
| `capabilities` | `{ chat, vision, embed, image, stt, tts, tool_call, json_mode, agent, streaming }` |
| `supported_models` | Reference to `ai_models` rows |
| `health` | `{ ok, latency_ms, last_checked_at }` |
| `config` | Non-secret defaults (baseURL, timeout, retries) |
| `regions` | Deployed regions |
| `version` | Adapter version (semver) |
| `visibility` | `platform` \| `tenant` (per-tenant custom adapters) |

Providers register at boot via `providers/registry/register.ts` reading declarative manifests (`provider.json`) in each adapter folder. Migrations version registry rows.

---

## 8. Provider Configuration

Layered configuration (later overrides earlier): defaults -> environment -> tenant -> user.

- **Secrets**: never in registry rows. Platform keys in Supabase Secrets (`LOVABLE_API_KEY`, `OPENAI_API_KEY`, ...); per-tenant BYOK in `tenant_secrets(tenant_id, provider_id, key_enc)` encrypted at rest.
- **Endpoints**: default per provider; overridable per tenant (self-hosted Ollama, private Azure deployment).
- **Timeouts/retries**: adapter defaults; overridable per capability.
- **Rate limits**: adapter-declared + tenant caps; enforced pre-flight.
- **Regions**: per tenant (residency).
- **Feature flags**: per provider (enable `streaming`, `tool_call`) via module 12.
- **Env overrides**: `dev` uses `Mock` by default; `prod` uses live adapters.
- **Default provider/model**: per tenant per task; falls back to platform default (Lovable Gateway + `google/gemini-3-flash-preview`).

Config resolution is pure; testable without I/O.

---

## 9. Capability Mapping

Every provider ships `capabilities.json`:

```
{
  "chat":         { "supported": true,  "streaming": true, "tool_call": true, "json_mode": true },
  "vision":       { "supported": true },
  "image_gen":    { "supported": false },
  "embeddings":   { "supported": true, "dimensions": [1536, 3072] },
  "stt":          { "supported": false },
  "tts":          { "supported": false },
  "agent":        { "supported": true }
}
```

Capability discovery: `AiGateway.capabilities({ task, model? })` returns the union across active providers. Router filters providers by required capability before scoring.

---

## 10. Provider Lifecycle

| Phase | Actions |
|---|---|
| Registration | Adapter package added, registry row inserted (migration), capabilities/models cataloged |
| Initialization | Factory builds instance per tenant on first use; secrets resolved; health probed |
| Activation | `status='active'`; router considers it |
| Usage | Requests routed; usage/telemetry recorded |
| Health Monitoring | Periodic probe (60s) + inline pass/fail counters; circuit breaker opens on threshold |
| Upgrade | New adapter version deployed; canary flag routes small % of traffic; rollback via flag |
| Disable | `status='disabled'`; router skips; queued requests fail fast |
| Removal | Deregister; retain audit/usage rows; secrets purged |
| Replacement | Alias mechanism (`chat.default -> openai/gpt-5`) points to a new provider/model without caller change |
| Migration | Blue/green: new adapter shadow-traffic + diff scoring, then flip alias |

---

## 11. Security Architecture

- **API keys**: platform keys in Supabase Secrets; tenant keys in `tenant_secrets` encrypted with AES-256-GCM using KMS-derived DEKs (envelope encryption); never logged.
- **Secrets management**: read only at adapter boundary; wiped from memory after use; no round-trip to client.
- **Encryption**: TLS 1.3 in transit; at-rest via Postgres + Storage defaults; customer-managed keys for enterprise.
- **RBAC**: slugs `ai.invoke`, `ai.invoke.<capability>`, `ai.manage_providers`, `ai.manage_keys`, `ai.view_usage`.
- **Audit logs (11)**: every invocation logs actor, tenant, provider, model, cost, latency, `prompt_hash`, `response_hash` (never raw prompt unless tenant opts in).
- **Prompt sanitization**: strip control characters, block instruction-injection markers in system-role fields, enforce max-length per model.
- **Input validation**: Zod on `AiRequest`; typed rejections.
- **Data privacy**: attachments via short-lived signed URLs; PII flagged in metadata; opt-in for prompt retention; per-tenant retention policy.
- **OWASP LLM Top-10**: prompt injection (guarded via allow-list for tool args), insecure output (schema enforcement), model DoS (rate limits, timeouts), sensitive info disclosure (redaction filters), supply chain (adapter version pinning), overreliance (agent step caps).
- **Egress**: adapters allowlisted destinations; deny private IPs (SSRF).

---

## 12. REST API Architecture

Base: `/api/v1/ai`. Idempotency-Key on mutating calls.

| Method + Path | Purpose |
|---|---|
| `POST /invoke` | Task-agnostic invocation (server picks provider) |
| `POST /chat` `POST /chat/stream` | Chat completions (SSE for stream) |
| `POST /embeddings` | Batch embeddings |
| `POST /images` | Generate image |
| `POST /speech/tts` `POST /speech/stt` | Audio in/out |
| `POST /agent/run` | Agent loop (future) |
| `GET /providers` | List (filterable by capability) |
| `POST /providers/:id/test` | Send synthetic request |
| `GET /providers/:id/health` | Live probe |
| `GET /providers/:id/models` | Reachable models |
| `POST /providers/:id/config` | Update non-secret config (admin) |
| `POST /providers/:id/keys` | Set/rotate secret (BYOK) via `add_secret` flow |
| `GET /providers/:id/analytics` | Usage/latency/cost |
| `DELETE /providers/:id` | Deregister (admin) |
| `GET /capabilities?task=` | Discovery |

All routes tenant-scoped and permissioned; edge functions never expose vendor keys to browsers.

---

## 13. Folder Structure

```
src/modules/ai/
  providers/
    interfaces/          # IProvider, IChat, IEmbeddings, IImage, IAudio, IStream
    base/                # BaseProvider (retries, timeouts, telemetry, errors)
    adapters/
      lovable-gateway/   # Default adapter (OpenAI-compatible)
      openai/
      google/
      anthropic/
      azure-openai/
      bedrock/
      groq/
      cohere/
      mistral/
      deepseek/
      openrouter/
      ollama/
      lm-studio/
      mock/              # Deterministic; used in tests and dev
    registry/            # Runtime catalog + manifest loader
    factory/             # Per-tenant instance builder + secret resolution
    strategies/          # Cost, Latency, Quality, Region routers
  services/              # AiGateway (public), Router, PolicyEnforcer, StreamNormalizer
  models/                # Domain entities: Provider, Model, Capability, Usage
  dto/                   # AiRequest/AiResponse contracts + Zod schemas
  validators/            # Request validation, prompt sanitization
  controllers/           # REST/edge fn adapters
  config/                # Layered config resolver
  middleware/            # Auth, quota, RLS, correlation
  events/                # Outbox to analytics/audit/notifications
  tests/                 # Unit + contract + integration + regression
  shared/                # Types, errors, constants
```

Rationale mirrors Workflow (00s) and Import/Export (00t): pure inner layers, thin outer adapters, no vendor SDKs outside `adapters/`.

---

## 14. Database Design

Tables (all with tenant_id + RLS + GRANTs per platform rules; timestamps `timestamptz` UTC):

- `ai_providers(id, slug UNIQUE, name, status, priority, visibility, version, regions text[], config jsonb, capabilities jsonb, created_at, updated_at)`
- `ai_models(id, provider_id fk, slug, family, modality text[], context_window, pricing_input_per_1k, pricing_output_per_1k, latency_class, quality_score, deprecated_at)` (already partially present as `ai_models`)
- `ai_provider_capabilities(provider_id, capability, config jsonb, PK(provider_id, capability))`
- `ai_provider_health(id, provider_id, ok bool, latency_ms int, error text, checked_at)` (partitioned monthly)
- `ai_usage_records(id, tenant_id, user_id, provider_id, model_id, task, input_tokens, output_tokens, cost_credits, latency_ms, success, correlation_id, created_at)` (partitioned monthly)
- `ai_provider_events(id, provider_id, event_type, payload jsonb, created_at)`
- `ai_provider_logs(id, provider_id, level, message, meta jsonb, created_at)` (retention 30d)
- `tenant_secrets(tenant_id, provider_id, key_enc bytea, kek_id text, created_at, rotated_at, PK(tenant_id, provider_id))`
- `ai_run_audit(id, request_id, tenant_id, user_id, provider_id, model_id, prompt_hash, response_hash, tool_calls jsonb, cost_credits, latency_ms, finish_reason, created_at)`

Indexes:
- `ai_usage_records(tenant_id, created_at desc)`, `(provider_id, created_at desc)`, `(model_id, created_at desc)`.
- `ai_provider_health(provider_id, checked_at desc)`.
- `ai_models(provider_id, deprecated_at nulls first)`.

Relationships: `ai_models.provider_id -> ai_providers.id`; `ai_usage_records.model_id -> ai_models.id`; `tenant_secrets.provider_id -> ai_providers.id`.

---

## 15. Performance

- **Connection pooling**: per-adapter HTTP keep-alive with bounded pool; separate pools per region.
- **Provider caching**: registry cached in memory (SWR, 60s) + Redis (future).
- **Lazy initialization**: factory instantiates on first tenant use; hot providers pre-warmed at boot.
- **Streaming**: normalize provider SSE into a single canonical stream; backpressure via async iterators.
- **Parallel processing**: batch embeddings across model max input; concurrent chunks bounded per tenant.
- **Response caching**: opt-in per capability; key = hash(model + normalized_prompt + params); TTL per feature.
- **Configuration caching**: layered resolver memoized per (tenant, provider); invalidated by change events.
- **Health check optimization**: passive first (inline pass/fail counters), active every 60s only on unused providers.

Targets: p95 gateway overhead < 20 ms; SSE first-byte < 200 ms above provider baseline; cache hit < 5 ms.

---

## 16. Monitoring

Metrics (Sentry + PostHog + optional Prometheus exposition):

| Metric | Type |
|---|---|
| `ai.provider.availability{provider}` | gauge |
| `ai.provider.latency_ms{provider,model,task}` | histogram |
| `ai.provider.success_rate{provider,model}` | ratio |
| `ai.provider.failure_rate{provider,model,error_type}` | ratio |
| `ai.provider.timeouts{provider,model}` | counter |
| `ai.provider.health.pass{provider}` | counter |
| `ai.api.requests{route,status}` | counter |
| `ai.tokens{provider,model,direction}` | counter |
| `ai.cost_credits{provider,model,tenant}` | counter |
| `ai.circuit_breaker.open{provider}` | gauge |

Alerts:
- Success rate < 95% for 5 min per (provider, model).
- p95 latency > 2x baseline for 10 min.
- Circuit breaker open > 5 min.
- Tenant nearing budget cap (> 80%).

---

## 17. Logging & Auditing

| Log | Store | Retention |
|---|---|---|
| Provider lifecycle | `ai_provider_events` | 12 months |
| Configuration changes | `audit_logs` (11) | 90d hot / 7y archive |
| Authentication (BYOK use) | `audit_logs` | per module 11 |
| Health checks | `ai_provider_health` (partitioned) | 90 days |
| Security events (key rotation, unauthorized access) | `audit_logs` | per module 11 |
| Invocation audit | `ai_run_audit` | 90d hot; long-term for compliance tenants |
| Performance | `ai_usage_records` | 90d hot / warehouse cold |

All logs carry `correlation_id`. Prompts/responses stored as hashes by default; raw text only when tenant opts in with contractual reason.

---

## 18. Testing Strategy

- **Unit**: request validators, router strategies, capability filter, streaming normalizer, cost calculator.
- **Mock providers**: `MockProvider` with scripted outputs; deterministic tokens/latency for regression.
- **Integration**: adapter -> vendor sandbox where available (Bedrock/Ollama/Azure emulators); recorded HTTP fixtures for OpenAI/Google.
- **Contract tests**: `IProvider` conformance suite executed against every adapter; missing methods must throw `CapabilityUnsupported`.
- **Load tests**: k6 target 1k RPS chat + 5k embeddings/sec; assert p95 targets.
- **Performance tests**: streaming first-byte and throughput per provider.
- **Security tests**: SSRF (adapter denies private IPs), prompt injection guards, secret leakage scanners on logs.
- **Regression**: golden invocations replayed; drift alerts on `finish_reason`, cost, latency envelope.

---

## 19. Scalability

- **Millions of requests**: gateway is stateless behind edge fns; horizontal scale trivial.
- **Multiple providers concurrently**: per-provider concurrency limits + circuit breakers isolate blast radius.
- **Enterprise customers**: dedicated lanes, per-tenant quotas, per-tenant regions and BYOK.
- **Global regions**: registry rows have `regions`; router prefers same-region providers; failover cross-region.
- **Marketplace**: plugins may register providers (sandbox + signed manifests).
- **AI agents**: agent runner sits above the gateway; agent steps use same interface.
- **Workflow automation**: AI actions in workflow (00s) call `AiGateway`.
- **Microservices migration**: gateway is a bounded context; can be lifted to a standalone service behind the same REST contract.

---

## 20. Common Anti-Patterns

| Anti-pattern | Symptom | Avoidance |
|---|---|---|
| Vendor lock-in | Direct SDK imports across the codebase | ESLint boundary; only `providers/adapters/*` may import SDKs |
| Hardcoded providers | `if (model.startsWith('gpt'))` in business code | Registry + capabilities; router picks |
| No standard interface | Each feature invents its own client | `AiGateway` is the only public entry |
| Duplicate integrations | Multiple teams write their own OpenAI client | Single adapter per vendor; PR reviewer enforces |
| Poor configuration | Secrets in code, env sprawl | Layered resolver + Supabase Secrets + tenant vault |
| No monitoring | Silent regressions | Mandatory usage + health metrics on every call |
| Weak security | Prompts logged with PII, keys in memory forever | Hash-by-default, scoped secret lifetime, RLS everywhere |
| No abstraction | Streaming shapes leak vendor SSE differences | Canonical chunk stream |
| Uncontrolled agent loops | Runaway tool calls | Step caps + budget guard in agent runner |
| No fallback | One provider down = feature down | Fallback chains + circuit breaker + queue |

---

## 21. Enterprise Best Practices

- **Architecture**: interface-first; adapters are thin; router is a strategy set.
- **Security**: least privilege, envelope encryption, hash-by-default logging, per-tenant vaults.
- **Performance**: streaming everywhere useful; connection reuse; batch embeddings; opt-in response cache.
- **Scalability**: stateless gateway, partitioned tables, regional routing.
- **Maintainability**: adapters versioned, registry migrations, contract test suite runs on every PR.
- **Developer experience**: `AiGateway.chat(...)` reads like a library call; adapter template scaffolds new provider in a day.
- **Operational excellence**: circuit breakers, health probes, runbook per alert, canary rollouts for new adapters.
- **Vendor independence**: alias-based model resolution (`chat.default` -> current best fit); swap without redeploy.

---

## 22. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-2)
- Objectives: interfaces, base provider, registry, factory, DTOs, validators.
- Deliverables: `IProvider` + Zod contracts + registry table + capabilities catalog.
- Dependencies: RBAC (02), Audit (11).
- Priority: P0. Complexity: M.
- Validation: contract tests scaffolded; MockProvider passes suite.

### Phase 2 - Lovable Gateway Adapter + Chat (Weeks 3-4)
- Deliverables: `lovable-gateway` adapter, `/ai/chat` + `/ai/chat/stream`, telemetry.
- Priority: P0. Complexity: M.
- Validation: end-to-end chat + streaming works via `AiGateway`.

### Phase 3 - Embeddings + Image + Audio (Weeks 5-6)
- Deliverables: `/ai/embeddings`, `/ai/images`, `/ai/speech/*` behind the same interface.
- Priority: P0. Complexity: M.

### Phase 4 - Provider Adapters Batch 1 (Weeks 7-9)
- Deliverables: OpenAI, Google, Anthropic, Groq adapters passing contract tests.
- Priority: P1. Complexity: M/H.

### Phase 5 - Router + Fallback + Circuit Breaker (Weeks 10-11)
- Deliverables: cost/latency/quality/region strategies; fallback chains.
- Priority: P1. Complexity: H.

### Phase 6 - BYOK + Tenant Vault (Weeks 12-13)
- Deliverables: `tenant_secrets` with envelope encryption; UI to set keys.
- Priority: P1. Complexity: M.

### Phase 7 - Enterprise Providers (Weeks 14-16)
- Deliverables: Azure OpenAI, AWS Bedrock, Mistral, Cohere, DeepSeek, OpenRouter.
- Priority: P2. Complexity: H.

### Phase 8 - Self-hosted (Ollama / LM Studio / generic) (Weeks 17-18)
- Priority: P2. Complexity: M.

### Phase 9 - Response Cache + Batch Embeddings (Weeks 19-20)
- Priority: P2. Complexity: M.

### Phase 10 - Agent Runner (Weeks 21-23)
- Deliverables: tool-call loop, step caps, budget guard, workflow (00s) hook.
- Priority: P2. Complexity: H.

### Phase 11 - Observability + Cost Dashboards (Weeks 24-25)
- Priority: P1. Complexity: M.

### Phase 12 - RAG Integration (Weeks 26-27)
- Deliverables: vector DB module + retrieval adapter used by chat.
- Priority: P2. Complexity: H.

### Phase 13 - Marketplace Providers + Plugin Sandboxing (Weeks 28-30)
- Priority: P3. Complexity: H.

### Phase 14 - Multi-region + Residency (Weeks 31-32)
- Priority: P3. Complexity: H.

Every phase ships behind a feature flag with a validation checklist (contract tests green, k6 targets met, security review signed).

---

## 23. Future Readiness

- **MCP servers**: MCP tool endpoints appear as tool providers; agent runner discovers via manifest.
- **AI agents**: multi-step planning atop the gateway; same interface; step caps + audit.
- **RAG**: embedding + retrieval + generation share the gateway; retrieval is a separate module.
- **Vector databases**: pluggable vector store adapters (`pgvector`, Pinecone, Weaviate, Qdrant) behind an `IVectorStore` interface parallel to `IProvider`.
- **Fine-tuned models**: registered like any model; `ai_models.family='ft'`, routing prefers per-tenant fine-tunes.
- **Self-hosted models**: Ollama/LM Studio/generic OpenAI-compatible endpoints already first-class.
- **Enterprise AI governance**: per-tenant policies (allowed providers, PII handling, retention, model deny-list).
- **Multi-region deployment**: registry `regions` + router selection + regional secret vaults.
- **Multi-tenancy**: `tenant_id` baked into every table + RLS + GUC (module 16).
- **Future providers**: pattern is stable; adding a vendor is scaffold + adapter + registry row.

---

**Guiding principle**: business code sees one AI, one contract, one cost, one audit trail. Vendors are configuration. That single invariant is what makes the AI platform buildable in 2026 and still evolvable in 2030.
