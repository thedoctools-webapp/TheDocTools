# Webhook Management Architecture

Owner: Principal Integration Architecture
Audience: Senior platform, backend, SRE, security engineers
Horizon: 2026 -> 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase: Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Future: Redis, Kafka, Kubernetes, Cloudflare Workers, AWS EventBridge

This document specifies the complete Webhook Management module: an event-driven, at-least-once, cryptographically signed delivery substrate that publishes platform events to customer endpoints with guaranteed retries, tenant isolation, and enterprise-grade observability. Every architectural decision is justified against Clean Architecture, DDD, Event-Driven principles, CloudEvents 1.0, and OWASP API Security Top 10.

Companion module: [13-integrations-webhooks.md](./13-integrations-webhooks.md) (operational surface). This document is the authoritative deep-dive.

---

## 1. Webhook Management Overview

### 1.1 Purpose
Provide first-class outbound event delivery so customers and third-party systems can react to state changes on the platform (user created, invoice paid, AI run finished, media processed) without polling. Provide the symmetric inbound receiver plane for provider callbacks (Paddle, Stripe, GitHub) with HMAC verification and idempotency.

### 1.2 Business goals
- Enable ecosystem/integration growth: partners build on our events.
- Reduce support load: state changes push, not pull.
- Unlock enterprise deals that require SIEM/iPaaS/EventBridge integration.
- Meet SLA of 99.5% delivery within 24h and 99.0% within 60s.

### 1.3 Technical goals
- **At-least-once** delivery with idempotency keys so consumers can dedupe.
- **Ordered per-endpoint** delivery is best-effort, not guaranteed (documented).
- **Signed** payloads (HMAC-SHA256, replay-protected).
- **Isolated** per workspace/tenant via RLS.
- **Observable** end-to-end with metrics, traces, delivery logs.
- **Elastically scalable** to billions of events/month with horizontal workers.

### 1.4 Responsibilities
- Endpoint CRUD, secret lifecycle, subscription filters.
- Event ingestion from other modules via a single internal `publish(event)` API.
- Queuing, signing, dispatching, retry, dead-lettering.
- Delivery logs, replay, admin UI, customer-facing UI.
- Inbound provider webhooks (verification + routing) as a symmetric plane.

### 1.5 Module boundaries
Out of scope:
- Notification fan-out to email/SMS/in-app (module 8).
- Realtime WebSocket streaming to browsers (Supabase Realtime).
- Event-sourcing / CQRS at the domain-model level.
- iPaaS/no-code builder (deferred to Automation Platform).

### 1.6 Integration strategy
Every module publishes via a single internal helper `publish(event_type, tenant_id, payload, {actor, correlation_id})`. The Webhook module owns transport concerns; producing modules own event schema. Event schemas are versioned in a registry (`webhook_event_schemas`) and validated at publish time.

Justification: single choke point enforces signing, filtering, RLS, and observability without every module reimplementing them (DRY, Clean Architecture ports/adapters).

---

## 2. Webhook Domain Model

```
Workspace 1───N WebhookEndpoint 1───N WebhookSubscription N───1 EventType
                     │                                              │
                     │ 1                                            │ N
                     ▼                                              ▼
              WebhookSecret                              WebhookEventSchema (versioned)
                     │
                     │ 1
                     ▼
               (owns keys)

Event ── publish ──> WebhookEvent (immutable) ──match──> N WebhookDelivery
                                                              │ 1..N
                                                              ▼
                                                    WebhookAttempt (audit)
                                                              │
                                                    on max fail ▼
                                                       DeadLetterEntry
```

### 2.1 Entities & responsibilities

| Entity | Responsibility |
|---|---|
| **WebhookEndpoint** | Customer-owned URL + config (active, description, api_version, headers, IP allowlist). Aggregate root. |
| **WebhookSecret** | Rotating HMAC signing keys bound to an endpoint. Never leaves DB in plaintext after creation. |
| **WebhookSubscription** | Junction: endpoint × event type × optional filter expression. Grants "you receive this event". |
| **EventType** | Catalog entry: stable slug (`invoice.paid`), category, current schema version, deprecation status. |
| **WebhookEventSchema** | JSON Schema for a `(event_type, version)` pair. Enforced at publish. |
| **WebhookEvent** | Immutable record of a published domain event: `event_type`, `payload`, `tenant_id`, `event_id (uuid)`, `occurred_at`. |
| **WebhookPayload** | Serialized CloudEvents-shaped body actually sent. Derived from WebhookEvent per endpoint api_version. |
| **WebhookDelivery** | One event × one endpoint. State machine: `pending → in_flight → succeeded | failed | dead_lettered`. |
| **WebhookAttempt** | Per-attempt record: request URL, response code, latency, error, attempted_at. Append-only audit. |
| **WebhookSignature** | Computed header value; also cached on the Delivery row for forensic replay. |
| **DeliveryQueue** | Logical queue (`pending` deliveries with due `next_retry_at`). Backed by table today; Redis/Kafka later. |
| **RetryPolicy** | Per-endpoint or default: max_attempts, backoff curve, jitter. |
| **DeadLetterEntry** | Terminal state row referencing the Delivery + last error. Reviewable, replayable. |
| **EventFilter** | Optional JSON expression (`jsonpath` / safe DSL) evaluated on payload; drops non-matching deliveries. |
| **DeliveryStatus** | Enum: `pending`, `in_flight`, `succeeded`, `failed`, `dead_lettered`, `disabled`. |
| **WebhookVersion** | `api_version` on endpoint pins the payload envelope shape (`2026-01-01`, etc.). |
| **AuditRecord** | Row in `webhook_audit`: who changed endpoint, secret, subscription, when, before/after. |

Invariants:
- Every WebhookDelivery is bound to exactly one WebhookEvent and one WebhookEndpoint.
- A WebhookSecret is never returned after creation (plaintext leaves server exactly once).
- Attempts of a Delivery are strictly monotonically numbered.
- `WebhookEvent.event_id` is unique per tenant; used as the CloudEvents `id` (idempotency guarantee for consumers).

---

## 3. Webhook Lifecycle

```
[Register Endpoint] -> [Generate Secret] -> [Subscribe to Events]
        │
[Domain module calls publish(event)]
        │
[Create WebhookEvent] -> [Match subscriptions + filters]
        │
[Create N WebhookDelivery(pending)] -> [Enqueue]
        │
[Dispatcher picks up] -> [Build payload for api_version] -> [Sign] -> [POST]
        │
    ┌───┴────────────────────────────┐
2xx │                        4xx/5xx/timeout
    ▼                                ▼
[succeeded] [record Attempt]   [Attempt failed]
                                     │
                     attempts < max ?│
                          yes ▼     no ▼
                    [schedule retry] [dead_lettered + notify]
                          │
                       (loops)
                          │
[After 30d succeeded rows purged; 90d failed retained; DLQ retained forever until acted on]
```

### 3.1 Stage justifications
- **Endpoint registration** is a workspace-scoped write requiring `webhooks.manage` permission. URL is validated (see §13) synchronously to fail fast.
- **Secret generation** uses CSPRNG (`crypto.randomBytes(32)` equivalent via Deno). Displayed once, then only its hash + last-4 stored.
- **Subscription** is explicit opt-in per event type to prevent noisy blanket subscriptions and to make GDPR data-flow reviews tractable.
- **Publish** is *synchronous write* to `webhook_events` inside the producing module's transaction when possible (transactional outbox pattern) so the event is not lost if the API request fails after the side effect.
- **Fan-out** (event -> N deliveries) is done by a background worker, not inline, so producing modules never block on subscription count.
- **Signing** happens at dispatch time (not publish) so key rotation and payload envelope changes apply to retries too.
- **Delivery** uses async fetch with 10s connect + 30s total timeout; larger allowed only for explicitly-tagged large-payload event types.
- **Retry** uses exponential backoff with jitter (see §5.5).
- **Dead-letter** notifies the endpoint owner and auto-disables the endpoint after N consecutive dead-letters.
- **Archival**: `succeeded` deliveries pruned after 30d; `failed`/`dead_lettered` after 90d; attempts summarized into `webhook_delivery_stats` before prune.

---

## 4. Supported Event Types

Event names use `resource.action` in snake_case, stable, versioned via envelope. Categories:

| Category | Examples |
|---|---|
| **user** | `user.created`, `user.updated`, `user.deleted`, `user.email_verified` |
| **auth** | `auth.session.created`, `auth.session.revoked`, `auth.mfa.enabled`, `auth.password.reset` |
| **organization** | `org.created`, `org.updated`, `org.deleted`, `org.owner_changed` |
| **team / workspace** | `workspace.member.invited`, `workspace.member.joined`, `workspace.member.removed`, `workspace.role.changed` |
| **billing** | `billing.customer.created`, `billing.tax_id.updated` |
| **subscription** | `subscription.created`, `subscription.updated`, `subscription.canceled`, `subscription.paused`, `subscription.resumed`, `subscription.trial_ending` |
| **payment** | `payment.succeeded`, `payment.failed`, `payment.refunded`, `payment.disputed` |
| **invoice** | `invoice.created`, `invoice.finalized`, `invoice.paid`, `invoice.uncollectible` |
| **media** | `media.uploaded`, `media.processed`, `media.deleted`, `media.scan.completed` |
| **storage** | `storage.quota.warning`, `storage.quota.exceeded` |
| **analytics** | `analytics.report.ready`, `analytics.export.completed` |
| **api** | `api_key.created`, `api_key.rotated`, `api_key.revoked`, `api.rate_limit.exceeded` |
| **admin** | `admin.impersonation.started`, `admin.impersonation.ended`, `admin.setting.changed` |
| **ai (future)** | `ai.run.started`, `ai.run.succeeded`, `ai.run.failed`, `ai.model.deployed`, `ai.moderation.flagged` |

Envelope (CloudEvents 1.0 compliant):
```
{
  "specversion": "1.0",
  "id": "<uuid>",                 // = webhook_events.event_id
  "type": "com.doctools.invoice.paid",
  "source": "https://api.doctools.com/workspaces/<id>",
  "time": "<ISO8601>",
  "datacontenttype": "application/json",
  "subject": "invoice/<id>",
  "dataschema": "https://schemas.doctools.com/invoice.paid/v1.json",
  "api_version": "2026-01-01",
  "tenant_id": "<uuid>",
  "data": { ... }
}
```

Justification: CloudEvents gives us EventBridge/Eventarc/Event Grid interop essentially for free (§25).

---

## 5. Delivery Engine

### 5.1 Asynchronous delivery
Producer never awaits network I/O. Publish writes to `webhook_events` inside the caller transaction; a separate worker fans out to deliveries and dispatches. Justification: producer p95 unaffected by slow customer endpoints.

### 5.2 Queued delivery
Today: Postgres-backed queue (`webhook_deliveries WHERE status='pending' AND next_retry_at <= now()`), pulled with `FOR UPDATE SKIP LOCKED`. Justification: no extra infra at current scale; ACID with the source of truth.

Future (>1k deliveries/sec sustained): move dispatch queue to Redis Streams or Kafka partitioned by `endpoint_id` for per-endpoint ordering + backpressure.

### 5.3 Parallel processing
Dispatcher workers pull batches of N (default 50) and dispatch concurrently via a bounded worker pool per endpoint (default 4). Per-endpoint concurrency cap prevents one customer from starving others *and* prevents us from DDoSing a slow customer.

### 5.4 Batch delivery
Opt-in per endpoint: coalesce up to K events of the same type within a W second window into a single `events[]` payload. Reduces cost for high-volume event streams (`analytics.*`).

### 5.5 Retry strategy
Default schedule (each with ±20% jitter): `30s, 2m, 10m, 1h, 6h, 24h` (7 attempts including initial). Exponential factor ~4.
Justification:
- Fast first retry recovers transient network blips.
- Long tail (24h) matches Stripe/GitHub industry norm, letting customers survive planned maintenance.
- Jitter avoids thundering herds after our-side outage.

Per-endpoint override allowed for enterprise SLAs.

### 5.6 Exponential backoff
`delay_i = base * factor^(i-1) * (1 ± jitter)`, capped at 24h. Encoded in `retry_policies` table.

### 5.7 Dead Letter Queue
After max attempts, Delivery moves to `dead_lettered`, a row is inserted in `webhook_dead_letters`, and the owner is notified. DLQ items are hand-replayable and searchable by event type / endpoint / error class.

### 5.8 Delivery timeout
- Connect timeout: 10s.
- Total request timeout: 30s (60s for `*.export.*` allowlist).
- Response body cap: 10 KB stored; excess truncated for logs.

### 5.9 Idempotency
Every request carries `Idempotency-Key: <delivery_id>` and CloudEvents `id`. Documentation instructs consumers to dedupe on either. Our dispatcher itself is idempotent: `Delivery.status` transitions guarded by `WHERE status='in_flight' AND lease_id=$1`.

### 5.10 Duplicate detection
Fan-out is guarded by unique `(event_id, endpoint_id)` in `webhook_deliveries`, so a retried fan-out worker cannot create duplicate deliveries.

---

## 6. Webhook Security

### 6.1 HMAC signatures
Header:
```
X-DocTools-Signature: t=<unix>,v1=<hex(hmac_sha256(secret, t + "." + body))>
```
Two-part format is Stripe-compatible; `t` prevents replay. Multiple `v1=` values may appear during secret rotation (both current + previous secret sign).

### 6.2 Secret rotation
Rotate endpoint yields a new active secret and marks old as `rotating` with a configurable grace window (default 24h) during which signatures include both. After grace, old secret is `revoked` and dropped from signing set. Plaintext shown once; storage is `pgcrypto` `digest(secret, 'sha256')` + last-4 for UI hints.

### 6.3 Replay protection
- We include `t` in the signed payload.
- We recommend consumers reject events where `|now - t| > 300s`.
- We include CloudEvents `id`; consumers dedupe.

### 6.4 Timestamp validation
For inbound provider webhooks we enforce the 5-minute window server-side and reject with 401 + audit event.

### 6.5 TLS enforcement
Endpoint URLs MUST be `https://` unless the workspace is in `dev` mode and the URL host is `localhost`. Non-HTTPS URLs rejected at registration.

### 6.6 IP allowlists
Endpoint may declare `allowed_source_ips` (customer-side firewall) for which we publish our egress CIDR list at `/.well-known/webhook-egress-ips.json`. For our inbound (provider) plane, we can enforce provider-published IP ranges.

### 6.7 Mutual TLS (future)
Endpoint may upload a CA bundle; dispatcher validates server cert against it and presents a client cert per workspace. Requires Cloudflare Workers / dedicated egress with SNI cert management.

### 6.8 Payload encryption (future)
Optional per-endpoint hybrid encryption: symmetric AES-256-GCM data key, wrapped with the endpoint's uploaded RSA/ECDH public key. Signature covers ciphertext.

---

## 7. Event Filtering

Layered filters, evaluated in order (all must pass):
1. **Category** filter (`billing.*`).
2. **Event type** filter (explicit list on subscription).
3. **Organization / workspace** filter (implicit: subscription is scoped to endpoint's workspace).
4. **User** filter (`payload.data.user_id IN [...]`).
5. **Module** filter (`payload.data.source_module = 'ai'`).
6. **Custom filter** — safe subset of jsonpath / JMESPath, evaluated in a sandbox, wall-clock capped at 5 ms. No arbitrary code.

### 7.1 Payload transformation
Optional per-subscription transform: safe expression that reshapes `data`. Same sandbox as filters. Used to strip PII or flatten structure for legacy consumers.

### 7.2 Future rule engine
Full CEP (complex event processing) layer with joins across events, windows, and derived events. Deferred; when built, it becomes a producer of new `event_type` values, not a bypass of this pipeline.

---

## 8. Delivery Monitoring

Every delivery row exposes:
- `status`, `attempt_count`, `next_retry_at`, `last_response_status`, `last_error_class`.
- `total_latency_ms` = last attempt duration.

Aggregated views (materialized hourly):
- `webhook_endpoint_health` — success_rate_1h/24h, p50/p95/p99 latency, active_alerts.
- `webhook_event_type_stats` — volume, success rate per event type.

Alerts:
- Endpoint success rate < 90% over 1h -> notify owner.
- Endpoint success rate < 50% over 15m -> auto-disable + notify.
- DLQ depth > 1000 for a workspace -> support ticket.

---

## 9. Relationships

| Related module | Relationship |
|---|---|
| **Users** | `webhook_events.actor_id` references `auth.users`; audit ties changes to a user. |
| **Organizations / Workspaces** | Endpoint is workspace-scoped. RLS pivots on `workspace_id`. |
| **Teams** | Team members inherit endpoint visibility via workspace membership + `webhooks.read` permission. |
| **API Keys** | Webhook management API is callable with API keys carrying `webhooks:write` scope. |
| **API Platform** | Webhooks are a first-class part of the public API; documented alongside REST. |
| **Notifications** | Webhook module *emits* to notifications on DLQ + endpoint auto-disable; does NOT deliver customer notifications (that's module 8). |
| **Billing** | Emits `invoice.*`, `subscription.*`, `payment.*`. Consumes nothing. |
| **Analytics** | Ships delivery metrics into analytics pipeline; consumes `analytics.report.ready` as producer. |
| **Administration** | Admin panel provides cross-workspace DLQ, force-disable, secret revoke. |
| **Dashboard** | Customer UI for endpoints, deliveries, replay. |
| **AI Platform (future)** | Emits `ai.run.*`, `ai.moderation.*`. Zero code change in webhook module. |

---

## 10. REST API Architecture

Base path: `/v1/workspaces/{workspace_id}/webhooks`. Authenticated via user JWT or API key with `webhooks:*` scopes.

| Method | Path | Purpose | Scope |
|---|---|---|---|
| POST | `/endpoints` | Register endpoint (returns secret ONCE) | `webhooks:write` |
| GET | `/endpoints` | List endpoints (cursor paginated) | `webhooks:read` |
| GET | `/endpoints/{id}` | Get endpoint (no secret) | `webhooks:read` |
| PATCH | `/endpoints/{id}` | Update (url, description, active, headers, api_version, retry_policy) | `webhooks:write` |
| DELETE | `/endpoints/{id}` | Soft-delete | `webhooks:write` |
| POST | `/endpoints/{id}/rotate-secret` | Rotate; returns new secret ONCE | `webhooks:write` |
| POST | `/endpoints/{id}/test` | Send synthetic `ping` event | `webhooks:write` |
| POST | `/endpoints/{id}/enable` / `/disable` | Toggle | `webhooks:write` |
| GET | `/endpoints/{id}/subscriptions` | List subs | `webhooks:read` |
| POST | `/endpoints/{id}/subscriptions` | Subscribe to event types + filter | `webhooks:write` |
| DELETE | `/subscriptions/{id}` | Unsubscribe | `webhooks:write` |
| GET | `/deliveries?endpoint_id=&status=&event_type=&cursor=` | List deliveries | `webhooks:read` |
| GET | `/deliveries/{id}` | Delivery detail incl. attempts | `webhooks:read` |
| POST | `/deliveries/{id}/replay` | Manual re-dispatch (creates new delivery) | `webhooks:write` |
| GET | `/dead-letters?...` | DLQ browse | `webhooks:read` |
| POST | `/dead-letters/{id}/replay` | Replay DLQ item | `webhooks:write` |
| GET | `/event-types` | Catalog + schemas | `webhooks:read` |
| GET | `/analytics/endpoints/{id}` | Health, latency, success rate over range | `webhooks:read` |

All list endpoints cursor-paginated (`cursor`, `limit<=100`). All mutations accept `Idempotency-Key`. Standard error envelope `{ error: { code, message, request_id } }`.

---

## 11. Database Design

All tables live in `public` with explicit `GRANT` + `ENABLE RLS` + `CREATE POLICY` in the same migration (project invariant). Roles never on `profiles`; `has_permission(auth.uid(), 'webhooks.manage')` used in policies.

```
webhook_endpoints(
  id uuid pk, workspace_id uuid fk, url text, description text,
  api_version text default '2026-01-01',
  is_active boolean default true, is_disabled_by_system boolean default false,
  disabled_reason text,
  headers jsonb default '{}', allowed_source_ips inet[] default '{}',
  retry_policy_id uuid fk, batch_config jsonb,
  consecutive_failures int default 0, last_success_at timestamptz,
  created_by uuid, created_at timestamptz, updated_at timestamptz,
  deleted_at timestamptz
)
-- indexes: (workspace_id, is_active), (workspace_id, deleted_at)

webhook_secrets(
  id uuid pk, endpoint_id uuid fk,
  secret_hash bytea not null, last_four text not null,
  status text check (status in ('active','rotating','revoked')),
  created_at timestamptz, revoked_at timestamptz,
  rotation_grace_ends_at timestamptz
)
-- unique: (endpoint_id) where status='active'
-- index: (endpoint_id, status)

webhook_event_types(
  slug text pk, category text, current_version text,
  is_deprecated boolean default false, description text
)

webhook_event_schemas(
  event_type text fk, version text, json_schema jsonb, created_at timestamptz,
  primary key (event_type, version)
)

webhook_subscriptions(
  id uuid pk, endpoint_id uuid fk, event_type text fk,
  filter_expression text, transform_expression text,
  created_by uuid, created_at timestamptz,
  unique (endpoint_id, event_type)
)

webhook_events(
  id uuid pk, event_id uuid unique,          -- CloudEvents id
  workspace_id uuid, event_type text, api_version text,
  payload jsonb, actor_id uuid, correlation_id uuid,
  occurred_at timestamptz, created_at timestamptz
)
-- partition by RANGE(created_at) monthly
-- index: (workspace_id, event_type, created_at desc)

webhook_deliveries(
  id uuid pk, event_uuid uuid fk webhook_events(id),
  endpoint_id uuid fk, workspace_id uuid,
  status text check (status in ('pending','in_flight','succeeded','failed','dead_lettered')),
  attempt_count int default 0, max_attempts int,
  next_retry_at timestamptz, last_attempt_at timestamptz,
  last_response_status int, last_error_class text, last_error text,
  lease_id uuid, leased_until timestamptz,
  signature text, request_headers jsonb,
  created_at timestamptz, completed_at timestamptz,
  unique (event_uuid, endpoint_id)
)
-- partition by RANGE(created_at) monthly
-- index: (status, next_retry_at) where status='pending'
-- index: (endpoint_id, created_at desc)
-- index: (workspace_id, status, created_at desc)

webhook_attempts(
  id bigserial pk, delivery_id uuid fk, attempt_number int,
  request_url text, response_status int, response_body text,
  response_headers jsonb, error_class text, error_message text,
  latency_ms int, attempted_at timestamptz
)
-- partition by RANGE(attempted_at) monthly
-- index: (delivery_id, attempt_number)

webhook_retry_policies(
  id uuid pk, workspace_id uuid nullable,     -- null = system default
  max_attempts int, base_delay_seconds int, factor numeric,
  max_delay_seconds int, jitter_pct numeric,
  created_at timestamptz
)

webhook_dead_letters(
  id uuid pk, delivery_id uuid fk unique, workspace_id uuid,
  endpoint_id uuid, event_type text,
  reason text, moved_at timestamptz, resolved_at timestamptz,
  resolved_by uuid, resolution_note text
)

webhook_endpoint_health_hourly(
  endpoint_id uuid, hour timestamptz,
  attempts int, successes int, failures int,
  p50_ms int, p95_ms int, p99_ms int,
  primary key (endpoint_id, hour)
)

webhook_audit(
  id bigserial pk, workspace_id uuid, actor_id uuid,
  action text, entity_type text, entity_id uuid,
  before jsonb, after jsonb, ip inet, ua text, created_at timestamptz
)
-- partition by RANGE(created_at) monthly
```

RLS policy sketch:
- Every workspace-scoped table: `SELECT/INSERT/UPDATE/DELETE` gated by `is_workspace_member(workspace_id, auth.uid())` AND `has_permission(auth.uid(), 'webhooks.read'|'webhooks.manage')`.
- `webhook_secrets`: no `SELECT` for anyone; only edge-function service role reads (used at dispatch time). Client never fetches secret_hash.
- `webhook_event_types`, `webhook_event_schemas`: `SELECT` to authenticated; write super_admin only.
- `webhook_dead_letters`: SELECT workspace admin; UPDATE workspace admin (resolution).
- Explicit `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated;` and `GRANT ALL ... TO service_role;` for every table per project invariant.

Justification for partitioning: `webhook_events`, `webhook_deliveries`, `webhook_attempts`, `webhook_audit` are append-heavy time-series. Monthly range partitions keep hot indexes small, make retention `DROP PARTITION` (O(1)) instead of `DELETE` (bloat + vacuum).

---

## 12. Folder Structure

```
supabase/functions/
├── webhook-dispatch/         # cron-triggered dispatcher (existing)
├── webhook-fanout/           # event -> deliveries fan-out worker
├── webhook-ingest-paddle/    # inbound provider (existing pattern)
├── webhook-ingest-stripe/
├── webhook-ingest-github/
└── _shared/
    ├── cors.ts
    ├── rate-limit.ts         # existing
    ├── hmac.ts               # sign + verify
    ├── cloudevents.ts        # envelope build + parse
    ├── retry.ts              # policy math
    └── filters.ts            # safe jsonpath evaluator

# Logical domain layering (applied inside functions + client hooks)
modules/webhooks/
├── controllers/              # HTTP handlers (edge fn entrypoints)
├── services/                 # PublishService, DispatchService, RetryService, SecretService
├── repositories/             # Endpoint, Delivery, Attempt, DLQ, Subscription
├── entities/                 # domain models (mirrors §2)
├── dto/                      # request/response types
├── validators/               # zod schemas for API + payload
├── middleware/               # auth, rbac, idempotency, rate-limit
├── delivery/                 # dispatch pipeline (build -> sign -> send -> record)
├── subscriptions/            # match, filter, transform
├── security/                 # secret lifecycle, ssrf guard, tls checks
├── retry/                    # backoff calc, DLQ mover
├── events/                   # event catalog + schema registry
├── routes/                   # route table for controllers
├── config/                   # timeouts, limits, egress CIDRs
├── tests/                    # unit + integration
└── shared/                   # cross-cutting utils
```

Directory purposes:
- `controllers/` — thin HTTP; parse, delegate, respond.
- `services/` — use-cases, transactional boundaries. No HTTP knowledge.
- `repositories/` — sole owners of SQL. Everything else calls them.
- `entities/` — pure domain, no framework imports (DDD).
- `delivery/` — dispatch pipeline stages as composable functions (Clean Architecture: framework-independent core).
- `security/` — signing, SSRF guards, TLS validation isolated for audit.
- `retry/` — backoff math + DLQ transitions; testable in isolation.
- `events/` — schema registry authoritative source.

Frontend hooks under `src/hooks/useWebhooks*.ts`; pages under `src/pages/dashboard/webhooks/`. Client never sees repository layer.

---

## 13. Validation Rules

| Field | Rule | Justification |
|---|---|---|
| **URL** | `https://` required (or `http://localhost` in dev). Max 2048 chars. DNS resolvable at registration. Block RFC1918, link-local, `169.254.169.254`, `::1` (SSRF). Recheck DNS at dispatch. | OWASP SSRF |
| **URL host** | not on blocklist; not our own domain | prevent loops |
| **Event types** | must exist in `webhook_event_types` and not deprecated | catalog integrity |
| **Subscription filter** | parses to safe AST; evaluated within 5 ms budget | DoS guard |
| **Secret** | server-generated only; never accepted from client | prevents weak secrets |
| **Retry policy** | max_attempts 1..12; base_delay 1..3600s; max_delay <= 24h | operational sanity |
| **Payload size** | <= 1 MB (default), <= 5 MB for allowlisted types | latency + cost |
| **Headers** | max 20 custom headers, name/value <= 1KB each; reserved names blocked (`Authorization`, `Host`, `X-DocTools-*`) | prevent header injection |
| **api_version** | must be known version in the version registry | stable envelope |
| **allowed_source_ips** | valid CIDR list, max 50 entries | firewall UX |

All validation via zod schemas at controller layer AND at DB via CHECK/triggers for defense in depth.

---

## 14. Security

- **Authentication**: user JWT (Supabase) or API key with scope `webhooks:*`.
- **HMAC verification** (inbound): constant-time compare; reject with 401.
- **Replay protection**: `t` in signature + 5-min window; consumer-side dedupe by `id`.
- **Secret management**: only hash + last-4 stored; secret returned once; rotation with grace; force-revoke on suspected leak.
- **RBAC**: `webhooks.read`, `webhooks.manage`, `webhooks.replay`, `webhooks.admin` slugs in `permissions` catalog.
- **Rate limiting**: per-workspace on API mutations (60/min); per-endpoint on `/test` (10/min); per-IP on inbound provider endpoints (600/min).
- **SSRF prevention**: URL validator + resolved-IP recheck at dispatch time; egress via allowlisted proxy in enterprise mode.
- **Audit logging**: every mutation writes to `webhook_audit` with before/after and actor.
- **OWASP API Top 10 mapping**:
  - API1 BOLA → RLS on workspace_id.
  - API2 Broken Auth → JWT + API-key scopes.
  - API3 BOPLA → whitelist DTO on responses; `secret_hash` never selected client-side.
  - API4 Unrestricted resource consumption → payload cap, timeout, per-endpoint concurrency cap, rate limits.
  - API5 BFLA → permission slugs.
  - API6 Sensitive business flows → replay + audit.
  - API7 SSRF → §14 + §13.
  - API8 Misconfig → CI test that every new table has GRANT + RLS.
  - API9 Improper inventory → event catalog + schema registry versioned.
  - API10 Unsafe consumption of third-party APIs → verify inbound signatures, size caps, JSON parse limits.

---

## 15. Performance

- **Queue processing**: batched pulls with `FOR UPDATE SKIP LOCKED`, lease pattern (`lease_id`, `leased_until`) so crashed workers auto-release.
- **Parallel delivery**: bounded per-endpoint concurrency; global worker pool sized to CPU × 4.
- **Caching**: endpoint config + active secret cached in-worker with 30s TTL; invalidated on `webhook_endpoint.updated` event.
- **Connection reuse**: `keep-alive` HTTP pool per worker; DNS cache with 60s TTL (respecting negative TTLs).
- **Compression**: `Accept-Encoding: gzip` from us; request body compressed with gzip when > 1KB (`Content-Encoding: gzip`), consumer opt-out header supported.
- **DB indexing**: see §11. Critical: partial index `(status, next_retry_at) WHERE status='pending'` keeps dispatcher scan tiny.
- **Horizontal scaling**: dispatcher and fan-out are stateless; scale by count. Lease + SKIP LOCKED provides safe concurrency.
- **Distributed workers**: future move to Kubernetes with HPA on queue depth metric.

Targets:
- Publish (in-transaction insert) p99 < 5 ms.
- Fan-out (event → deliveries) p95 < 500 ms after publish.
- Delivery attempt p95 < 200 ms excluding consumer time.
- Dispatcher throughput: 1k deliveries/sec/worker sustained.

---

## 16. Monitoring

Metric taxonomy (Prometheus/OTLP):
- `webhook.publish{event_type,workspace}` — counter.
- `webhook.fanout.deliveries_created{event_type}` — counter.
- `webhook.dispatch.attempt{endpoint,status_class}` — counter.
- `webhook.dispatch.latency_ms{endpoint}` — histogram.
- `webhook.retry.scheduled{endpoint,attempt_number}` — counter.
- `webhook.dlq.moved{event_type,error_class}` — counter.
- `webhook.queue.depth{state}` — gauge (pending, in_flight, dlq).
- `webhook.endpoint.consecutive_failures{endpoint}` — gauge.
- `webhook.endpoint.autodisabled{workspace}` — counter.

Health rollups: `webhook_endpoint_health_hourly` (§11).

Alerts (SLO-driven):
- Global dispatch success rate < 99% for 15m → page SRE.
- Queue depth > 100k for 10m → page.
- Fan-out lag (event age of oldest unfanned) > 60s → warn.
- DLQ growth rate > 100/min for 15m → page.
- Any workspace with success < 50%/15m → auto-disable + notify workspace admin.

Dashboards: per-workspace endpoint health, global system health, event-type volume, retry heatmap.

---

## 17. Logging & Auditing

| Log stream | Contents | Retention |
|---|---|---|
| **Delivery logs** | `webhook_attempts` rows (structured, one per attempt) | 90d hot, then archive |
| **Retry logs** | included in attempt row + `retry_scheduled` audit event | 90d |
| **Endpoint logs** | CRUD in `webhook_audit` | 2y |
| **Security logs** | signature failures (inbound), auth failures, secret rotate/revoke, force-disable | 2y, ship to SIEM |
| **Access logs** | edge function access via platform logs | 30d |
| **Audit logs** | `webhook_audit` before/after | 2y (regulated), 7y on enterprise plan |
| **Compliance logs** | PII-scrubbed export of audit + delivery summaries | 7y in cold storage |

Rules:
- Never log full payload bodies for events tagged `pii=true` in the schema registry; log only fingerprint + size + schema.
- Never log signature secrets.
- All logs carry `correlation_id`, `workspace_id`, `event_id`, `delivery_id`.

---

## 18. Event-Driven Architecture

Internal domain events (published on Postgres LISTEN/NOTIFY, later Kafka):

| Event | Producer | Consumers |
|---|---|---|
| `webhook.registered` | endpoint controller | audit, admin dashboard, notifications |
| `webhook.updated` | endpoint controller | audit, config cache invalidator |
| `webhook.deleted` | endpoint controller | audit, subscription cleanup |
| `webhook.event.published` | publish service | fan-out worker, analytics |
| `webhook.delivery.succeeded` | dispatcher | health rollup, endpoint counter reset |
| `webhook.delivery.failed` | dispatcher | health rollup, retry scheduler, alert engine |
| `webhook.retry.scheduled` | retry service | metrics |
| `webhook.deadletter.created` | retry service | notifications (workspace admin), alert engine, support |
| `webhook.secret.rotated` | secret service | audit, security SIEM |
| `webhook.endpoint.autodisabled` | health monitor | notifications, audit, admin panel |

Justification: pub/sub decouples producers (endpoint mutations, dispatcher) from consumers (analytics, alerting, cache invalidation). Adding a new consumer never touches producers (Open/Closed).

Transactional outbox pattern for `webhook.event.published`: producing modules INSERT into `webhook_events` in the same DB transaction as their business write; fan-out reads asynchronously. Guarantees no lost events on producer crash.

---

## 19. Integration Strategy

- **Users**: `user.*` events emitted from `handle_new_user` trigger via `publish()`. `webhook_events.actor_id` links delivery back to the user who triggered it.
- **Organizations / Workspaces**: endpoint pinned to `workspace_id`; RLS enforces access.
- **Teams**: membership + `has_permission` drives which team members see the endpoint UI.
- **API Keys**: webhook endpoints managed via API keys with `webhooks:*` scopes; a key's revocation cascades to disable its programmatic access, not the endpoints it created.
- **API Platform**: webhooks are a public-API surface; OpenAPI spec published; SDKs generated.
- **Billing**: emits `subscription.*`, `payment.*`, `invoice.*`. Billing module is a pure producer; it never queries webhook tables.
- **Notifications**: webhook module *emits* `webhook.deadletter.created` into notifications, which then emails workspace admin. Symmetric separation.
- **Analytics**: dispatcher writes counters into analytics pipeline; workspace analytics UI shows webhook health.
- **Dashboard**: React pages under `/dashboard/webhooks/*` using `useWebhooks*` hooks.
- **Administration**: admin panel provides cross-workspace views, force-disable, secret revoke, DLQ triage.
- **AI Platform (future)**: emits `ai.*` events with zero changes to webhook module (proves the abstraction).

---

## 20. Testing Strategy

- **Unit** — pure functions: HMAC signer, backoff calc, filter evaluator, envelope builder. 100% branch coverage on security-critical paths.
- **Integration** — spin up ephemeral Postgres + edge fn; assert end-to-end publish → fan-out → deliver against a local echo server.
- **Delivery tests** — matrix: 2xx, 3xx (no follow), 4xx (no retry except 429 and 408), 5xx (retry), timeout, DNS failure, TLS failure, invalid JSON body from consumer.
- **Retry tests** — deterministic clock; verify schedule matches policy including jitter bounds.
- **Signature verification tests** — pgTAP + Deno tests using published test vectors (Stripe-compatible v1 sig).
- **Performance tests** — k6 script targeting 5k deliveries/sec sustained; assert p95 dispatcher latency and no queue growth.
- **Security tests** — SSRF matrix (RFC1918, DNS rebinding, redirect to 169.254.169.254), HMAC constant-time proof, replay window enforcement, permission matrix.
- **Regression tests** — every fixed bug adds a case; suite runs on every PR.
- **Chaos tests** — kill dispatcher mid-dispatch, verify lease expiry recovers; block egress; corrupt payload; simulate customer 500 storm and verify circuit breaker.

CI gates: unit + integration on every PR; performance + chaos nightly.

---

## 21. Scalability

- **Billions of events/month**: partitioned tables + Kafka future migration keep hot set bounded. At 10B events/mo (~4k/s avg), monthly partition ≈ 830M rows, ~200 GB — manageable with retention.
- **Millions of endpoints**: endpoint config cached in-worker; catalog fetch is one indexed lookup.
- **Enterprise customers**: per-workspace concurrency caps, dedicated retry policy, optional dedicated dispatcher pool (noisy-neighbor isolation).
- **Multi-tenant**: RLS everywhere + workspace_id in every hot index.
- **Global regions**: dispatcher runs in nearest region to consumer (geo-routed via egress proxy). Event storage remains in primary region; deliveries can be shipped to regional workers via Kafka.
- **Horizontal scaling**: stateless dispatcher + fan-out; scale by replica count.
- **Distributed queues**: migration path Postgres queue -> Redis Streams -> Kafka partitioned by `endpoint_id` (preserves per-endpoint order best-effort).
- **Microservices migration**: current edge-function layout maps 1:1 to future services (fan-out svc, dispatch svc, ingest svc). Contracts are HTTP + DB, both preserved.

---

## 22. Common Anti-Patterns

| Anti-pattern | Why bad | How we avoid |
|---|---|---|
| **Synchronous delivery inside request** | producer latency held hostage to consumer | publish writes to outbox; dispatcher async |
| **No retry strategy** | any transient blip = permanent data loss | mandatory retry policy with backoff + jitter |
| **Weak signatures** (`Authorization: Bearer <secret>`) | header leak = full impersonation | HMAC-SHA256, timestamp, replay-guard, rotation |
| **No DLQ** | failures pile up in queue forever, or are silently dropped | explicit DLQ + notify + replay tools |
| **No idempotency** | consumers double-charge, duplicate emails | CloudEvents `id` + `Idempotency-Key` header + docs |
| **Hardcoded event types** | can't add events without deploy | catalog + schema registry, dynamic subscription |
| **Poor monitoring** | can't answer "why did my webhook fail?" | per-attempt logs, hourly rollups, per-endpoint dashboards |
| **Weak secret rotation** | breach = pray | rotate with grace window, dual-signing, force-revoke tool |
| **Unbounded payload size** | one large event = OOM | 1 MB default cap, per-type allowlist |
| **SSRF-blind URL registration** | attacker points webhook at metadata endpoint | URL validator + resolved-IP recheck at dispatch |
| **Per-request DB fetch of secret** | dispatcher becomes DB-bound | in-worker cache with pub/sub invalidation |
| **Ordered delivery guarantees** | impossible at scale, sets false expectations | documented best-effort; consumers dedupe by `id` |

---

## 23. Enterprise Best Practices

- **Webhook design**: verb-noun stable slugs, versioned envelope, additive changes only in a version; breaking changes = new version + deprecation calendar.
- **Event-driven architecture**: transactional outbox; single publish API; consumers idempotent.
- **Security**: signed + timestamped; rotate on any suspicion; TLS-only; SSRF-guard; secrets never logged.
- **Performance**: async everywhere; connection reuse; bounded per-endpoint concurrency; compression.
- **Scalability**: partition time-series tables; stateless workers; queue that supports SKIP LOCKED or partitions.
- **Maintainability**: layered folders (controllers/services/repositories/entities); pure delivery pipeline; contracts in a registry.
- **Developer experience**: `/test` endpoint sends a `ping`; interactive log viewer with replay; SDK signature-verify helpers; local receiver CLI (`doctools listen`) mirroring `stripe listen`.
- **Operational excellence**: SLOs with error budgets; runbook per alert; auto-disable protects both sides; DLQ triage UI.
- **API integration**: consumers get retry-after headers on our 429s; we honor `Retry-After` from consumers on 429/503.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (weeks 1-2)
- Objectives: catalog, endpoints CRUD, secret lifecycle, RLS, audit.
- Deliverables: tables `webhook_endpoints`, `webhook_secrets`, `webhook_event_types`, `webhook_event_schemas`, `webhook_audit`; API §10 rows 1-9; dashboard endpoint UI.
- Dependencies: Users, Workspaces, RBAC, API Keys.
- Priority: P0. Complexity: M.
- Validation: create/rotate/test/disable endpoint; secret shown once; RLS proved with pgTAP.

### Phase 2 — Publish + Fan-out (weeks 3-4)
- Objectives: `publish()` helper, transactional outbox, fan-out worker.
- Deliverables: `webhook_events`, `webhook_subscriptions`, `webhook_deliveries`; fan-out edge function; subscription API.
- Priority: P0. Complexity: M.
- Validation: publish 10k events, all matching deliveries created; per-tenant isolation via RLS.

### Phase 3 — Dispatch + Retry + DLQ (weeks 5-6)
- Objectives: dispatcher pipeline, backoff, DLQ.
- Deliverables: `webhook-dispatch` upgraded (lease, backoff, DLQ move), `webhook_attempts`, `webhook_retry_policies`, `webhook_dead_letters`.
- Priority: P0. Complexity: L.
- Validation: matrix delivery test (2xx/4xx/5xx/timeout); retry schedule verified; DLQ populated + replay works.

### Phase 4 — Security hardening (week 7)
- Objectives: HMAC + replay guards; SSRF validator; secret rotation w/ grace; RBAC scopes.
- Deliverables: `security/` module, updated middleware, secret rotate endpoint.
- Priority: P0. Complexity: M.
- Validation: pen-test SSRF matrix; signature vectors match Stripe format; grace window observed.

### Phase 5 — Observability (week 8)
- Objectives: metrics, alerts, health rollups, delivery log UI.
- Deliverables: `webhook_endpoint_health_hourly`, dashboards, alert rules, log/replay UI.
- Priority: P0. Complexity: M.
- Validation: SLO dashboard live; alert fires in staging fault injection.

### Phase 6 — Filtering + Transforms (weeks 9-10)
- Objectives: safe filter DSL, transform sandbox.
- Deliverables: `filters.ts`, subscription filter/transform fields, UI editor.
- Priority: P1. Complexity: M.
- Validation: 5 ms budget enforced; malicious expressions blocked.

### Phase 7 — Batching + Compression (week 11)
- Objectives: batch delivery for high-volume types; gzip.
- Deliverables: `batch_config`, dispatcher batch path.
- Priority: P1. Complexity: M.
- Validation: 10x reduction on `analytics.*` request count.

### Phase 8 — Enterprise features (weeks 12-14)
- Objectives: mTLS, IP allowlist advertisement, payload encryption, dedicated retry policies, per-workspace worker pool.
- Deliverables: mTLS cert store, `.well-known/webhook-egress-ips.json`, encryption module.
- Priority: P1. Complexity: L.
- Validation: enterprise reference customer live.

### Phase 9 — Ecosystem interop (weeks 15-18)
- Objectives: CloudEvents envelope, EventBridge/Eventarc/Event Grid sinks.
- Deliverables: sink adapters, per-endpoint "protocol" field.
- Priority: P2. Complexity: L.
- Validation: EventBridge sink receives our events verified by AWS console.

### Phase 10 — Scale-out (post-launch)
- Objectives: Redis/Kafka queue migration; multi-region dispatchers; AI retry optimization.
- Priority: P2. Complexity: XL.
- Validation: 10k dispatches/sec sustained; regional latency reduction.

Each phase gated on: tests green, RLS/GRANT audit clean, dashboards live, runbook written.

---

## 25. Future Readiness

- **Event streaming**: Kafka topic per event category; consumers can tap either webhooks OR the stream. Same `event_id` across both.
- **CloudEvents 1.0**: envelope is compliant from day one (§4) — zero migration to formal spec.
- **AWS EventBridge**: add "endpoint kind = eventbridge" with region + bus ARN; dispatcher signs with SigV4 instead of HMAC.
- **Google Eventarc**: endpoint kind = eventarc; deliver via Pub/Sub topic with OIDC token auth.
- **Azure Event Grid**: endpoint kind = eventgrid; SAS token auth; envelope translated to Event Grid schema (already close to CloudEvents).
- **Multi-region delivery**: regional dispatchers read from partitioned queue by consumer geohint; central plane owns state.
- **AI-powered retry optimization**: model learns per-endpoint failure patterns to pick optimal backoff (skip retries during known maintenance windows; accelerate during recovering-from-outage windows).
- **Smart failure classification**: LLM/rules classifier tags errors (`transient_network`, `consumer_500_bug`, `auth_misconfig`, `payload_too_large`) — drives auto-suggested fixes to customer.
- **Enterprise event bus**: exposing an inbound event API (customers publish into us) makes us a symmetric integration hub.
- **Hybrid cloud**: run dispatcher inside customer VPC (self-hosted worker) that pulls signed job envelopes from us; useful for regulated verticals where webhook payload must never traverse public internet.

Every future path is an additive endpoint kind, sink adapter, or queue backend — none require breaking changes to the domain model or public API. That property is the core measure of this architecture's success.
