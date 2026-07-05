# 00l | Activity Timeline Architecture

> Sibling to 00-00k. Pure architecture. No SQL migrations, no React, no service code.
> Cross-references: [00 README](./README.md), [00c Modules](./00c-modules.md), [00f REST API](./00f-rest-api.md), [00h Exception Handling](./00h-exception-handling.md), [00i Logging](./00i-logging-architecture.md), [00j Queue & Jobs](./00j-queue-background-jobs.md), [00k Statistics Engine](./00k-statistics-engine.md).

---

## 1. Activity Timeline Overview

The Activity Timeline is the **user-facing, chronological, permission-scoped record of meaningful business events** across the platform. It is distinct from:

- **Audit Logs** (00i): tamper-evident compliance record, admin/security scope, immutable, long retention.
- **Application Logs** (00i): engineering diagnostics, high-cardinality, short retention.
- **Analytics Events** (00k): aggregated numeric signals for KPIs.

The Timeline is the **narrative layer**: "who did what, to what, when, and why it matters" surfaced back to end users, teams, admins, and compliance officers.

| Value axis     | Delivered outcome                                                                 |
| -------------- | --------------------------------------------------------------------------------- |
| Business       | Transparency across teams, faster onboarding, reduced support load                |
| Engineering    | Correlation-id-driven debugging path from UI event to job to DB write             |
| User           | "What happened on my account/team/resource" answered without contacting support    |
| Audit          | Immutable, filterable, exportable trail for SOC2 / ISO 27001 / GDPR requests      |
| Operational    | Real-time visibility into system-wide activity, anomaly spotting, incident triage |

Design philosophy: **write once, read many, never mutate, always scoped by permission**.

---

## 2. Activity Timeline Architecture

Layered flow, aligned with Clean Architecture and the existing 00-series:

```
[Frontend]
  Dashboard | Timeline widgets | Resource-scoped timelines | Admin console
        │  React Query, SSE/WebSocket client (future)
        ▼
[REST API]  /api/v1/activities/*
        │  Controllers (thin) | Zod DTO validation (00g) | Auth guard | RBAC guard
        ▼
[Service Layer]
        │  ActivityService | TimelineService | ActivityFilterService | ActivityExportService
        ▼
[Event Processing]
        │  Domain event dispatcher | Handlers | Listeners | Enrichers | Redactors
        ▼
[Repository Layer]
        │  ActivityRepository | TimelineReadModelRepository
        ▼
[Database]   PostgreSQL: activities (partitioned), activities_read_model, activity_subscriptions
[Cache]      Per-scope recent-window cache (Redis-ready, in-memory today)
[Monitoring] Metrics, structured logs (00i), Sentry, PostHog
[Real-time]  (Future) Postgres LISTEN/NOTIFY → SSE/WebSocket gateway → Kafka
```

**End-to-end flow (write path)**:
1. Domain action executes in a service (e.g., `UserService.updateRole`).
2. Inside the same DB transaction, the service emits a domain event to the **Activity Outbox** (transactional outbox pattern from 00j).
3. A background worker drains the outbox, enriches (actor, tenant, ip, ua, correlation-id), redacts sensitive fields, and writes an immutable row to `activities`.
4. A projector updates a denormalized `activities_read_model` optimized for the timeline query shape.
5. A notifier fans out: notifications module (00c), real-time gateway (future), analytics rollup (00k).

**End-to-end flow (read path)**:
1. Client requests `GET /api/v1/activities?scope=...&filter=...`.
2. Controller validates DTO, resolves actor + permissions.
3. Service injects mandatory tenant/team/resource scope filters and calls the read-model repository.
4. Cache checked for hot window (last N minutes per scope), else Postgres keyset-paginated query.
5. Response shaped, sensitive fields masked per RBAC, returned with `next_cursor`.

---

## 3. Activity Lifecycle

| Phase                  | Responsibility                                                                 |
| ---------------------- | ------------------------------------------------------------------------------ |
| Event Trigger          | Domain service emits typed event (`user.role.changed`, `media.uploaded`, ...)  |
| Validation             | Zod schema per event type; unknown types rejected, never silently dropped      |
| Event Creation         | Enriched with actor, tenant, correlation-id, request-id, ip, ua                |
| Persistence            | Append-only insert into partitioned `activities`; outbox pattern guarantees delivery |
| Timeline Generation    | Projector writes denormalized read-model row keyed by scope for fast queries   |
| Notification           | Optional fan-out to notifications module for user-visible alerts               |
| Real-time Broadcasting | (Future) Publish to SSE/WebSocket channel `activity:<scope>`                   |
| Archiving              | Partitions older than hot window moved to cold storage (S3 Parquet, future)    |
| Retention              | Category-specific TTL: security 7y, admin 3y, user-action 1y, cosmetic 90d     |
| Deletion Policy        | Hard delete only on GDPR erasure; tombstone in read-model preserves audit trail|

Immutability is enforced by DB grants (no `UPDATE`/`DELETE` for app roles on `activities`) and by RLS policies.

---

## 4. Activity Categories

Categorization drives filtering, retention, RBAC, and severity defaults.

| Category              | Examples                                                          | Default severity | Default retention |
| --------------------- | ----------------------------------------------------------------- | ---------------- | ----------------- |
| `auth`                | login, logout, mfa.enabled, password.reset                        | info / warn      | 1y                |
| `user.registration`   | signup, email.verified, profile.completed                         | info             | 3y                |
| `profile`             | name/avatar/email updated                                         | info             | 1y                |
| `rbac`                | role.assigned, role.revoked, permission.granted                   | warn             | 3y                |
| `team`                | team.created, member.invited, member.removed, ownership.transfer  | warn             | 3y                |
| `cms`                 | post.created, post.published, post.unpublished, revision.created  | info             | 2y                |
| `categories` / `tags` | created, renamed, merged, deleted                                 | info             | 1y                |
| `media`               | uploaded, replaced, deleted, moved                                | info             | 1y                |
| `settings`            | tenant/workspace/user settings changed                            | warn             | 3y                |
| `api`                 | api_key.created, api_key.revoked, quota.exceeded                  | warn             | 3y                |
| `admin`               | impersonation.start/stop, feature_flag.toggled, plan.changed      | critical         | 7y                |
| `audit`               | policy.changed, export.generated, gdpr.erasure.executed           | critical         | 7y                |
| `security`            | brute_force.detected, suspicious.login, token.revoked             | critical         | 7y                |
| `billing` (future)    | invoice.paid, subscription.upgraded, dunning.started              | warn             | 7y                |
| `marketplace` (future)| listing.published, install.completed, review.posted               | info             | 3y                |
| `ai` (future)         | run.started, run.completed, credits.consumed                      | info             | 1y                |

---

## 5. Timeline Event Structure

Canonical event contract. All events conform, regardless of source module.

| Field            | Type      | Purpose                                                                 |
| ---------------- | --------- | ----------------------------------------------------------------------- |
| `event_id`       | uuidv7    | Globally unique, time-ordered, primary key                              |
| `event_type`     | string    | Fully-qualified dotted name: `<module>.<resource>.<action>`             |
| `event_category` | enum      | One of §4 categories                                                    |
| `timestamp`      | timestamptz | Event time (server-authoritative, not client)                         |
| `actor_id`       | uuid null | User who triggered; null for system events                              |
| `actor_type`     | enum      | `user` \| `system` \| `service` \| `integration` \| `anonymous`         |
| `tenant_id`      | uuid null | Multi-tenancy scope                                                     |
| `team_id`        | uuid null | Team/workspace scope                                                    |
| `module`         | string    | Owning module (`cms`, `rbac`, `media`, ...)                             |
| `resource_type`  | string    | Target entity (`post`, `user`, `role`, ...)                             |
| `resource_id`    | string    | Target entity id                                                        |
| `action`         | string    | Verb (`create`, `update`, `delete`, `publish`, ...)                     |
| `description`    | string    | Human-readable, i18n-key friendly, never contains secrets               |
| `severity`       | enum      | `debug` \| `info` \| `warn` \| `critical`                               |
| `status`         | enum      | `success` \| `failure` \| `partial` \| `pending`                        |
| `metadata`       | jsonb     | Bounded (<= 4 KB), schema-validated per event_type, redacted            |
| `ip_address`     | inet null | Truncated per privacy policy (/24 IPv4, /48 IPv6)                       |
| `user_agent`     | string    | Parsed and normalized                                                   |
| `session_id`     | uuid null | Auth session correlation                                                |
| `request_id`     | uuid      | HTTP request id (00f)                                                   |
| `correlation_id` | uuid      | End-to-end trace id spanning jobs (00j) and logs (00i)                  |
| `parent_event_id`| uuid null | Chains related events (e.g., bulk import parent → children)             |
| `related_events` | uuid[]    | Cross-references (denormalized for read speed)                          |
| `schema_version` | smallint  | Enables safe evolution of `metadata` shape                              |

Immutable after insert. Field-level redaction handled by enrichers before persistence.

---

## 6. Folder Structure

```
src/activity/
├── timeline/                # Timeline read-model orchestration
│   ├── TimelineService.ts
│   ├── TimelineQuery.ts     # Query grammar
│   └── projectors/          # Read-model projectors per category
├── events/                  # Event type definitions & Zod schemas
│   ├── registry.ts          # Central event_type registry (single source of truth)
│   ├── auth.events.ts
│   ├── rbac.events.ts
│   ├── cms.events.ts
│   └── ...
├── handlers/                # Domain event → activity row transformers
├── listeners/               # Cross-module subscribers (notifications, analytics)
├── services/
│   ├── ActivityService.ts
│   ├── ActivityFilterService.ts
│   └── ActivityExportService.ts
├── repositories/
│   ├── ActivityRepository.ts
│   └── TimelineReadModelRepository.ts
├── policies/                # RBAC + visibility rules per category
├── filters/                 # Reusable filter builders, saved filters
├── search/                  # Full-text + faceted search adapters
├── monitoring/              # Metrics, health, SLO probes
├── shared/                  # Enrichers, redactors, IP truncator, UA parser
├── config/                  # Retention map, severity map, category map
└── utils/                   # Cursor codec, i18n helpers
```

Each directory owns one concern; nothing here calls React or HTTP directly (Clean Architecture boundary).

---

## 7. Timeline UI Design

- **Chronological feed** grouped by day / hour with sticky date headers.
- **Grouping** collapses bursts (e.g., "Alice uploaded 12 files") using `parent_event_id` and a UI-level coalescer.
- **Icons + colors** driven by `event_category` and `severity`; single source of truth in a UI token map.
- **Badges** for `status=failure`, `severity=critical`, `actor_type=system`.
- **Avatars** for actor; fallback initials; hover-card with actor context.
- **Expandable details** reveal `metadata`, correlation-id (copyable), and jump-to-resource link.
- **Infinite scroll** via keyset pagination cursor; **explicit pagination** available for admin views.
- **Responsive** two-column (desktop) → single-column (mobile), matching DocTools dark theme (#0B1220, primary #5B8CFF).
- **Accessibility**: semantic `<ol>`, `aria-live="polite"` for realtime inserts, keyboard-navigable expanders, WCAG AA contrast.

---

## 8. Filtering & Search

Query grammar (mirrors 00k stats grammar for consistency):

```
scope=user:<id>|team:<id>|resource:<type>:<id>|tenant:<id>|global
filter.category=auth,rbac
filter.action=create,delete
filter.severity=warn,critical
filter.status=failure
filter.actor=<user_id>
filter.module=cms
range=2026-01-01..2026-07-05
q=<free text>
sort=-timestamp
cursor=<opaque>
limit=50
```

- **Full-text search** on `description` + selected `metadata` fields via Postgres `tsvector` (GIN index).
- **Saved filters** stored per user in `activity_saved_filters` with sharing scoped by RBAC.
- **Custom filters** built via composable predicate objects; server-side whitelist prevents injection.

---

## 9. Real-Time Updates

Phased delivery model:

| Era | Transport                 | Use case                                     |
| --- | ------------------------- | -------------------------------------------- |
| 1   | Polling (React Query)     | Current default; 15-30s interval on active tab |
| 2   | Server-Sent Events        | One-way push, per-scope channel, simple ops  |
| 3   | WebSockets                | Bi-directional (typing indicators, presence) |
| 4   | Kafka + fanout service    | Cross-region, millions of concurrent clients |

Push semantics: **at-least-once with client-side dedupe by `event_id`**. Clients maintain a high-water-mark cursor and reconcile via a `since=<cursor>` REST fallback after reconnect.

Push notifications (mobile/web) triggered only for user-subscribed categories via `notification_preferences`.

---

## 10. Activity APIs

REST surface under `/api/v1/activities` (aligned with 00f):

| Method | Path                                   | Purpose                            |
| ------ | -------------------------------------- | ---------------------------------- |
| GET    | `/activities`                          | Filtered, paginated timeline feed  |
| GET    | `/activities/recent`                   | Last-N convenience endpoint        |
| GET    | `/activities/:event_id`                | Single event with full metadata    |
| GET    | `/activities/:event_id/related`        | Correlation-id / parent chain      |
| GET    | `/activities/search`                   | Full-text + faceted search         |
| POST   | `/activities/export`                   | Async export job (CSV/JSON/Parquet)|
| GET    | `/activities/exports/:job_id`          | Export job status + signed URL     |
| GET    | `/activities/saved-filters`            | User-saved filters                 |
| POST   | `/activities/saved-filters`            | Create saved filter                |
| GET    | `/activities/subscriptions` (future)   | Real-time channel tokens           |

All endpoints: RBAC-gated, scope-injected, rate-limited (00f), correlation-id echoed.

---

## 11. Security

- **RBAC**: permission slugs `activity.<scope>.read`, `activity.export`, `activity.admin.read` gated via `has_permission()`.
- **Permission filtering** applied at the service layer, never trusted from the client.
- **Sensitive-data masking** via a redactor registry keyed by `event_type` + field path; PII never enters `metadata` raw.
- **Immutable events**: DB grants deny `UPDATE`/`DELETE` to `authenticated` and `anon`; only `service_role` may correct via compensating events, never edits.
- **Tamper resistance**: append-only + optional per-day hash chain (previous-day root stored in `audit_logs`).
- **OWASP**: input validation (Zod), output encoding, rate limiting, IP truncation, no user-controlled SQL, signed export URLs with short TTL.

---

## 12. Performance Optimization

- **Keyset pagination** on `(timestamp desc, event_id desc)`; no OFFSET.
- **Composite indexes** per common scope: `(tenant_id, timestamp desc)`, `(team_id, timestamp desc)`, `(actor_id, timestamp desc)`, `(resource_type, resource_id, timestamp desc)`.
- **Partitioning** by month on `activities`; drop-partition retention (fast) instead of DELETE.
- **Denormalized read model** avoids joins on hot paths.
- **Tiered cache**: request-scope → in-memory LRU → Redis (future) with `scope:cursor` keys, invalidation via projector pubsub.
- **Batch inserts** from outbox worker; COPY for backfills.
- **Compression** via TOAST for `metadata`; Parquet+ZSTD for cold storage.
- **GIN index** for full-text and jsonb path filters, applied selectively.

---

## 13. Data Retention

- **Retention map** in `config/retention.ts` keyed by category (see §4).
- **Archiving**: partitions older than hot window (default 90d) exported to S3 Parquet, then dropped from OLTP.
- **Soft delete** at the read-model level (tombstone) to preserve chain integrity.
- **Hard delete** only for GDPR erasure requests; erasure emits a `privacy.erasure.executed` event (which itself is retained per compliance).
- **Compliance**: SOC2 (7y for security/admin), GDPR (right to erasure honored via pseudonymization, actor_id nulled, resource_id hashed).
- **Backup**: daily logical + weekly physical; archived partitions replicated cross-region.

---

## 14. Monitoring & Observability

Metrics (exposed to 00i logging + PostHog + Sentry):

| Metric                                | Purpose                          | Alert threshold           |
| ------------------------------------- | -------------------------------- | ------------------------- |
| `activity.ingest.rate`                | Events/sec                       | Spike > 5× 7d baseline    |
| `activity.outbox.lag_ms`              | Outbox → activities delay        | p95 > 30s for 5m          |
| `activity.projector.lag_ms`           | Activities → read-model delay    | p95 > 10s for 5m          |
| `activity.api.latency_ms`             | Read API latency                 | p95 > 400ms               |
| `activity.api.error_rate`             | 5xx rate                         | > 1% over 5m              |
| `activity.failed_events`              | Redaction/validation failures    | > 0 (page)                |
| `activity.storage.bytes`              | Partition size growth            | > 20% wow deviation       |
| `activity.realtime.connections`       | (Future) SSE/WS clients          | Capacity plan             |

Every event carries `correlation_id` for end-to-end tracing across logs (00i), jobs (00j), and stats (00k).

---

## 15. Integration Strategy

| Consumer                | Contract                                                                 |
| ----------------------- | ------------------------------------------------------------------------ |
| Dashboard               | Read `TimelineService.recent(scope)` for widgets                         |
| Notifications           | Listener maps event → notification template per `notification_preferences`|
| Audit Logs              | Category=`audit`/`admin`/`security` mirrored to hash-chained audit store |
| Analytics (00k)         | Rollup consumes `activity_daily` for `activity.<category>.count`         |
| Monitoring              | Metrics exporter reads `activity` counters, exposes to Sentry/PostHog    |
| Workflow Engine (future)| Trigger nodes subscribe by `event_type` pattern                         |
| Billing (future)        | Emits its own events; consumes `plan.changed` for dunning timelines      |
| Marketplace (future)    | Emits install/review events; consumes for developer dashboards           |

Integration always via **event contracts**, never via direct DB reads across modules.

---

## 16. Testing Strategy

- **Unit**: enrichers, redactors, projector pure functions, cursor codec, filter builder.
- **Integration**: outbox → activities → read-model happy path per category (golden events).
- **Contract**: each `event_type` schema versioned; snapshot tests prevent silent shape drift.
- **Performance**: query latency budget per index (`p95 < 100ms at 100M rows`).
- **Load**: sustained 5k events/sec ingest + 500 rps read for 30 minutes.
- **Filter/search**: fuzz tests on grammar, injection attempts, permission bypass attempts.
- **Permission tests**: matrix of (role × scope × category) confirming visibility rules.
- **Real-time**: reconnect + backfill test (`since=` cursor) with dropped connections.
- **Chaos**: kill projector mid-batch, assert no data loss (outbox replay).

---

## 17. Scalability

- **Vertical**: monthly partitions + partial indexes keep hot set small.
- **Horizontal read**: read-replicas routed by service; read-model may live on replica.
- **Sharding**: partition by `tenant_id` hash once single-tenant partitions exceed ~100M rows/month.
- **Event bus**: Postgres LISTEN/NOTIFY → NATS/Redis Streams → Kafka as volume grows.
- **Multi-region**: write in home region, async replicate activities to read regions; timeline reads always local.
- **Microservices**: activity module extractable as a service; event contracts already decouple it.
- **Cold path**: OLAP (BigQuery/Snowflake) fed by archived Parquet for cross-tenant analytics.

Design target: **1M tenants, 1B events/month, 10k rps read, sub-second timeline latency**.

---

## 18. Common Activity Timeline Anti-Patterns

| Anti-pattern           | Mitigation                                                          |
| ---------------------- | ------------------------------------------------------------------- |
| Logging everything     | Central `event_type` registry; PR gate rejects unregistered events  |
| Missing important events | Category coverage checklist per module in Definition of Done       |
| Mutable records        | DB grants deny UPDATE/DELETE; compensating events for corrections   |
| Poor search            | tsvector + GIN + saved filters + faceted grammar                    |
| No filtering           | Grammar defined day one; UI filters generated from schema           |
| Heavy queries          | Keyset pagination, denormalized read model, partition pruning       |
| No pagination          | Cursor mandatory; hard cap on `limit`                               |
| No retention policy    | Per-category TTL in config; monthly partition drops automated       |
| Duplicate events       | Idempotency key = (event_type, actor_id, resource_id, dedupe_hash)  |
| Cross-tenant leakage   | Scope injection at service; RLS as defense in depth                 |
| Sensitive data in feed | Redactor registry; schema validation of `metadata`                  |
| Silent event loss      | Transactional outbox + DLQ + alert on `activity.failed_events`      |

---

## 19. Enterprise Best Practices

- **Architecture**: single event registry, single retention map, single severity map | no ad-hoc events.
- **Performance**: keyset only, partitioned always, denormalize for reads, cache last-N per scope.
- **Security**: RBAC at service, RLS at DB, redaction at ingest, immutable by grant.
- **Compliance**: retention by category, GDPR erasure via pseudonymization, hash-chain for high-severity.
- **Scalability**: outbox + projector pattern from day one, even on single Postgres.
- **Maintainability**: event contracts versioned; deprecations announced one minor release ahead.
- **Developer Experience**: `emitActivity(eventType, payload)` one-liner; TS types generated from registry.
- **Operational Excellence**: SLOs published (ingest lag, projector lag, read latency); dashboards default-installed.

---

## 20. Implementation Roadmap

| Phase | Objectives                              | Deliverables                                                  | Depends on | Priority | Complexity | Validation                                    |
| ----- | --------------------------------------- | ------------------------------------------------------------- | ---------- | -------- | ---------- | --------------------------------------------- |
| 1     | Foundations                             | Event registry, category/severity/retention configs, folder structure | 00c, 00g   | P0       | S          | Registry loads, types generated               |
| 2     | Persistence                             | `activities` partitioned table, outbox worker, immutability grants   | 00j        | P0       | M          | Insert → row in <1s, no UPDATE allowed        |
| 3     | Read model + Timeline API               | Projector, `activities_read_model`, `GET /activities`, keyset paging  | Phase 2    | P0       | M          | p95 < 200ms at 10M rows                       |
| 4     | Filtering & Search                      | Grammar, tsvector index, saved filters                        | Phase 3    | P1       | M          | Filter matrix tests pass                      |
| 5     | Dashboard integration                   | Recent-activity widget, resource-scoped timelines             | Phase 3    | P1       | S          | Widget renders per scope with RBAC            |
| 6     | Notifications + Audit fan-out           | Listeners, mapping to notifications & audit_logs              | 00c        | P1       | M          | Category=security event → notification + audit|
| 7     | Exports                                 | Async CSV/JSON export via 00j                                 | 00j        | P2       | M          | 1M-row export completes, signed URL returned  |
| 8     | Retention & archiving                   | Partition drop job, Parquet export, GDPR erasure flow         | Phase 2    | P1       | M          | Old partitions removed; erasure verified      |
| 9     | Real-time (SSE)                         | LISTEN/NOTIFY bridge, SSE endpoint, client reconnect          | Phase 3    | P2       | L          | 1k concurrent SSE clients, no missed events   |
| 10    | Multi-tenant & multi-region             | Tenant sharding readiness, region-local reads                 | 00c        | P2       | L          | Cross-region read latency < 100ms             |
| 11    | Future modules (billing/marketplace/AI) | Event contracts + listeners                                   | Product    | P3       | S per mod  | New event_type appears in timeline in <1s     |

---

## 21. Future Readiness

- **Billing**: `billing.invoice.paid`, `billing.subscription.upgraded` slot into existing categories; retention 7y.
- **Marketplace**: `marketplace.listing.published`, `marketplace.install.completed`; per-developer scope.
- **Plugin System**: sandboxed plugins emit via a signed SDK; plugin_id becomes a first-class scope.
- **Workflow Automation**: workflow engine both **consumes** (triggers) and **emits** (`workflow.run.*`) events.
- **AI Modules**: `ai.run.started/completed`, `ai.credits.consumed`; correlation-id links UI → job → activity.
- **Event Streaming**: Postgres → Debezium → Kafka; timeline becomes a materialized view of the stream.
- **Kafka Integration**: consumer groups per downstream (notifications, analytics, data lake).
- **Multi-tenancy**: tenant sharding + per-tenant retention overrides for enterprise contracts.
- **Enterprise Customers**: SSO-scoped exports, BYO-KMS encryption for archived partitions, VPC-peered read replicas.
- **Multi-region Deployment**: home-region writes, async replication, region-local timeline reads, conflict-free by design (append-only + uuidv7).

---

*End of 00l | Activity Timeline Architecture.*
