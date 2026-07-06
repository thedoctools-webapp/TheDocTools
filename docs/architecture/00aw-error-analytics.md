# Error Analytics Architecture

Owner: Principal Architecture, SRE, Incident Response
Audience: Senior engineers, platform, SRE, security, on-call
Horizon: 2026 → 2030
Stack of record: React 18 + Vite + TypeScript + Tailwind (frontend) | Lovable Cloud (Supabase: PostgreSQL 15, PostgREST, GoTrue, Edge Functions on Deno) | Future: Redis, Kafka, OpenTelemetry, Sentry-compatible protocol, Prometheus, Grafana, Kubernetes

> An error nobody sees is an outage waiting to happen. Every exception, rejection, and failed dependency call must be captured, grouped, correlated, and either explained or actioned within one on-call shift.

---

## 1. Error Analytics Overview

### 1.1 Purpose
The Error Analytics module is the **single system of record for failures** across every runtime, tenant, region, and dependency. It captures errors from browsers, edge functions, databases, queues, storage, billing, and third-party services, groups them intelligently, escalates them into incidents when they cross thresholds, and provides the artifacts (stack traces, breadcrumbs, correlated traces, deployment context) needed for root cause analysis.

### 1.2 Business Goals
- Reduce customer-visible defects and preserve trust through fast detection.
- Meet enterprise contractual **MTTD / MTTR** targets and produce audit-ready incident evidence.
- Reduce operational cost by preventing duplicate war-rooms on the same root cause.
- Enable engineering velocity: developers get precise, deduplicated, actionable signals — not noise.

### 1.3 Technical Goals
- **Zero-loss capture** on critical paths (server-side), best-effort on the browser (beacon + retry).
- **Intelligent grouping** — one root cause is one issue, even across releases, users, and locales.
- **Correlation** — every error links to trace / request / user / deployment / performance context.
- **PII-safe by construction** — scrubbing happens before persistence, never after.
- **Vendor-neutral** — Sentry-compatible envelope for potential future SaaS mirror; OpenTelemetry for traces.
- **Cost-bounded** — sampling, quota per source, aggregation-first storage.

### 1.4 Responsibilities
Owns:
- Error ingestion, sanitization, fingerprinting, grouping, storage.
- Incident lifecycle: creation, escalation, assignment, timeline, resolution, postmortem linkage.
- Correlation with performance metrics, traces, deployments.
- Alert generation and lifecycle (delivery routed via Notifications).
- Search, dashboards, exports, retention.

Does NOT own:
- Metric time-series (Performance Metrics module).
- Business analytics (Analytics module).
- Alert channel delivery (Notifications module).
- Log-line storage beyond error-attached context (dedicated logging pipeline).

### 1.5 Module Boundaries
```
[Frontend]       ─┐
[Edge fns]       ─┤
[DB / Storage]   ─┤   ┌──────────────────────────────────────┐
[Queues]         ─┼──►│           ERROR ANALYTICS            │──► [Dashboards]
[Billing / Auth] ─┤   │ ingest → scrub → group → correlate   │──► [Incidents]
[3P webhooks]    ─┤   │        → alert → serve               │──► [Alerts → Notifications]
[AI Gateway]     ─┘   └──────────────────────────────────────┘──► [Postmortems / Audit]
                                    ▲                    │
                                    │                    ▼
                             [OTel context]        [Perf Metrics correlation]
```

### 1.6 Integration Strategy
- **Inbound**: browser SDK (beacon), OTel exception spans from backends, `pg_stat_*` for DB errors, adapters for 3P webhooks.
- **Outbound**: `error.*` events consumed by Notifications, Administration, Performance Metrics.
- **APIs**: REST for dashboards and admin; Sentry-envelope-compatible ingest for third-party SDK reuse.
- **Exports**: signed URLs; warehouse sync in later phases.

---

## 2. Error Analytics Domain Model

Logical `err` schema; physical tables in `public`, prefixed `err_`.

| Entity | Responsibility |
|---|---|
| **ErrorEvent** | The atomic capture: one occurrence of a failure with full context (stack, breadcrumbs, tags, user, request, trace). Append-only. |
| **ErrorGroup** | Deduplicated logical issue derived from the fingerprint of ErrorEvents. First seen / last seen / count / status live here. |
| **Exception** | Structured exception payload (type, message, module) attached to an ErrorEvent; multiple exceptions per event (chained). |
| **StackTrace** | Structured frames (filename, function, line, in_app, symbolicated). Deduplicated by hash and referenced by Exception. |
| **CrashReport** | Frontend / mobile crash-specific payload (renderer, session, prior breadcrumbs). Subtype of ErrorEvent. |
| **Incident** | Human-tracked operational failure. May span many ErrorGroups. Has lifecycle, severity, assignment, timeline. |
| **IncidentTimeline** | Append-only ordered log of state transitions, comments, actions, links (audit-grade). |
| **RootCauseAnalysis** | Structured postmortem: contributing factors, corrective actions, prevention items. Linked to Incident. |
| **ErrorCategory** | Enum-ish taxonomy: validation, business, runtime, dependency, database, network, security, infrastructure, third_party. |
| **ErrorSeverity** | Enum: `info`, `warning`, `error`, `critical`, `fatal`. Drives routing + retention. |
| **AffectedService** | Registered service producing errors (frontend build, edge fn, worker). |
| **AffectedModule** | Product/domain module (billing, auth, storage, api). Enables ownership routing. |
| **DeploymentVersion** | Git SHA + release tag active when the error was captured; enables release correlation. |
| **Environment** | `production`, `staging`, `preview`, `dev`. Physical separation of retention + alerting policy. |
| **Resolution** | Terminal state of a group/incident: `fixed`, `wontfix`, `duplicate`, `configuration`, `external`. Requires reason. |
| **Alert** | Fired notification instance derived from an alert rule; has lifecycle (`firing`, `ack`, `resolved`). |
| **RecoveryAction** | Recorded remediation (rollback, config change, feature-flag flip) attached to an Incident. |

**Invariants**:
- ErrorEvent is append-only; corrections are new events.
- ErrorGroup is deterministically derived from fingerprint(events); no manual group creation.
- Incident may span groups but always has ≥ 1 group link.
- Resolution requires an actor + reason + timestamp; no silent closure.
- All PII scrubbing runs **before** insert; never store then scrub.

---

## 3. Error Sources

Every source registers as `AffectedService` with owner team, environment, cardinality budget, and quota.

| Source | Signal | Collector |
|---|---|---|
| **Frontend Errors** | `window.onerror`, `unhandledrejection`, React error boundary, network failures | Browser SDK → `/err/ingest/browser` beacon |
| **Backend Errors** | Uncaught exceptions in edge functions, thrown errors in request handlers | OTel exception spans + explicit `captureException` |
| **API Errors** | 4xx (validation/auth) and 5xx classified with `reason` label | API middleware wrapper |
| **Authentication Errors** | Login failures, MFA failures, token issues | Auth event stream |
| **Authorization Errors** | RLS denials, RBAC failures | DB error stream + middleware |
| **Database Errors** | SQL errors, deadlocks, statement timeouts, RLS violations | `postgres_logs` scraper + Supabase analytics query |
| **Storage Errors** | Upload failures, quota exceeded, provider errors | Storage adapter hooks |
| **Queue Failures** | Job failures, DLQ arrivals, retry exhaustion | Worker runtime |
| **Background Job Failures** | Scheduled job failures, cron errors | Cron runner |
| **Billing Errors** | Webhook signature failures, checkout errors, dunning failures | Billing service hooks |
| **Payment Errors** | Provider errors, declined charges (classified: user vs system) | Payments adapter |
| **Media Processing Errors** | Transcode / thumbnail / OCR failures | Media pipeline |
| **Network Errors** | DNS, TLS, upstream timeouts | HTTP client wrapper |
| **Infrastructure Failures** | OOMs, container restarts, disk full, provider incidents | Health scraper + provider webhooks |
| **Future AI Platform Errors** | Model failures, timeout, quota, safety refusal | AI Gateway wrapper |

All sources normalize to a canonical `ErrorEvent` at the collector boundary.

---

## 4. Error Collection Pipeline

```
[Sources emit]
     │
     ▼
┌──────────────────┐
│ 1. CAPTURE       │  browser beacon / OTel exception / adapter → raw envelope
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 2. VALIDATE      │  schema, source auth, size caps, allowed types
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 3. SANITIZE      │  strip control chars, cap field sizes, normalize newlines
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 4. PII REMOVAL   │  redact emails, tokens, secrets, card-like patterns, IPs (hash)
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 5. FINGERPRINT   │  stable hash from (type, top in-app frames, canonicalized message)
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 6. DEDUPLICATE   │  same fingerprint + short window → increment group counter
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 7. GROUP         │  create/attach ErrorGroup; carry first_seen / last_seen / stats
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 8. CLASSIFY      │  category + severity via rules engine
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 9. CORRELATE     │  attach trace_id, request_id, deployment, user_id (hashed)
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 10. STORE        │  event + normalized frames + group upsert
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 11. ALERT        │  evaluate rules: new group, spike, regression, quota breach
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 12. REPORT       │  materialize incident report, weekly digest, RCA linkage
└──────────────────┘
     │
     ▼
┌──────────────────┐
│ 13. ARCHIVE      │  keep sample events per group cold; retain group metadata hot
└──────────────────┘
```

Every stage is idempotent, backpressure-aware, and observable.

---

## 5. Error Classification Engine

Rules-based first (transparent + auditable), ML-augmented later (Phase 8). Rule shape: `(match) → (category, severity, tags, owner_team)`.

| Class | Signal | Default severity |
|---|---|---|
| **Validation Errors** | Zod / schema failures; 400s with validation reason | `warning` |
| **Business Logic Errors** | Domain assertion failures (e.g., "invoice already paid") | `warning` |
| **Application Exceptions** | Uncaught exceptions with in-app frames | `error` |
| **Runtime Errors** | TypeErrors, ReferenceErrors, JS runtime crashes | `error` |
| **Dependency Failures** | Upstream API failure (Paddle, Stripe, AI Gateway) | `error` (spike → `critical`) |
| **Database Failures** | SQLSTATE outside expected set (deadlock, timeout, connection) | `critical` |
| **Network Failures** | DNS, TLS, connection reset | `warning` (spike → `critical`) |
| **Security Events** | Repeated auth failure, RLS violation, abuse patterns | `critical` |
| **Infrastructure Failures** | OOM, disk full, provider incident | `critical` |
| **Third-Party Service Failures** | Provider 5xx / SLA breach | `error` |

Severity **promotion rules**: any class can promote to `critical` if `rate > baseline × 5 for 5m` or if `impacted_users > threshold`.

Category and severity are stamped at ingest and re-evaluated by a nightly reclassifier that respects manual overrides (audited).

---

## 6. Incident Management

State machine:

```
detected → triaged → mitigated → resolved → postmortem_pending → closed
                     ↑    ↓
                     └── reopened
```

- **Incident Creation**: automatic when alert rule fires with severity ≥ `critical`; manual by on-call.
- **Assignment**: routed by `AffectedModule.owner_team`; secondary via escalation policy.
- **Status Tracking**: state + severity + impact estimate (users, revenue, requests).
- **Priority Levels**: `P1..P5` mapped from severity + impact; SLA per priority (P1 respond ≤ 5 min).
- **Escalation Rules**: unacked P1 → paging escalates every 5 min through 3 tiers; time-based + acknowledgment-based.
- **Resolution Workflow**: mitigation event → verification → resolution reason (`fix`, `rollback`, `config`, `external`) → close.
- **Postmortem Reports**: required for P1/P2; template with contributing factors, timeline, corrective actions, owner + due date.
- **Knowledge Base Links**: runbooks per rule; past-incident links via RCA similarity.
- **Recovery Tracking**: RecoveryAction entries reference the change (deploy id, flag flip); post-recovery health check gated before closure.

---

## 7. Root Cause Analysis

- **Error Correlation**: group ↔ group similarity (fingerprint neighborhood, temporal co-occurrence).
- **Distributed Tracing**: `trace_id` on every event; drill from error → trace → spans → dependency.
- **Dependency Mapping**: service catalog + edges (who calls whom); highlight the offending edge.
- **Deployment Correlation**: overlay deploys on error timeline; auto-detect regressions post-deploy (< 30 min).
- **Database Correlation**: match error time with slow queries, deadlocks, connection saturation.
- **Infrastructure Correlation**: overlay CPU / memory / disk / connection events.
- **Log Correlation**: pull log context around `request_id` + `trace_id` on demand (not eagerly stored).
- **Historical Pattern Analysis**: "seen before" — nearest neighbors from past incidents with resolution notes.

The RCA view is one page: error group → timeline → correlated signals → past occurrences → runbook.

---

## 8. Alerting & Notifications

Alert kinds:
- **Critical Alerts** — severity `critical`/`fatal`, or SLO burn breach.
- **Warning Alerts** — trend deteriorations, non-critical spikes.
- **Threshold Alerts** — static rules (e.g., "5xx rate > 1% for 5m").
- **Repeated Error Alerts** — same group crossing `N events / 5m` or new group with `N events / 10m`.
- **Regression Alerts** — group re-opens after being marked `resolved`.
- **New Group Alerts** — first-seen with severity ≥ `error` in production.
- **Incident Notifications** — created/escalated/resolved lifecycle events.
- **Escalation Policies** — team → secondary team → engineering manager, with configurable wait per tier.

Delivery channels via Notifications module: in-app, email, webhook, Slack (future), PagerDuty-compatible webhook.

Deduplication: per fingerprint + rolling window; alert storms grouped into a single "incident umbrella" with rollup counts.

---

## 9. Relationships

```
users ─────────┐
orgs ──────────┤       ┌── ErrorGroup ──► Incident ──► RCA
teams ─────────┤       │        │             │
               ▼       │        ▼             ▼
    AffectedService ── ErrorEvent ── Alert ── Notifications
               ▲
               │
    correlates with Performance Metrics, Analytics, Deployment, Storage, Billing, Admin, AI
```

FKs the module uses (via labels/ids on events, never cross-module joins at query time):
- `user_id` (hashed if consent-less), `org_id`, `team_id` (routing), `deployment_id`, `trace_id`, `request_id`.

---

## 10. REST API Architecture

Base: `/api/v1/err`. RBAC via `has_permission(user_id, slug)`. Scopes: `err.read`, `err.read.org`, `err.admin`, `err.incident.manage`, `err.export`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard` | headline: open incidents, top groups, error rate, MTTR |
| GET | `/groups` | list groups: filters (env, service, module, severity, status) |
| GET | `/groups/:id` | group detail with samples, timeline, correlations |
| GET | `/events/:id` | full event with stack, breadcrumbs, context |
| GET | `/incidents` | list incidents with status/priority filters |
| GET | `/incidents/:id` | incident detail + timeline + linked groups + RCA |
| POST | `/incidents` | create manual incident |
| POST | `/incidents/:id/acknowledge` | ack |
| POST | `/incidents/:id/assign` | reassign |
| POST | `/incidents/:id/escalate` | manual escalate |
| POST | `/incidents/:id/resolve` | resolve with reason |
| POST | `/incidents/:id/postmortem` | attach postmortem body |
| GET | `/stacktraces/:hash` | canonical stack trace by hash |
| GET | `/search` | full-text search across messages / titles / tags |
| GET | `/timeline` | time-bucketed event counts (for a filter set) |
| POST | `/reports` | request report generation |
| GET | `/alerts` | active + recent alerts |
| POST | `/exports` | CSV/JSON export |
| POST | `/ingest/browser` | browser beacon (unauth, rate-limited) |
| POST | `/ingest/otlp` | OTLP exception spans (source-authenticated) |
| POST | `/ingest/webhook/:source` | 3P provider webhook adapter |

Envelope `{ data, meta: { generated_at, provisional }, links }`. Cursor pagination. ETag on aggregated reads. Idempotency-Key on POST.

---

## 11. Database Design

All under `public`, prefixed `err_`, with GRANT + RLS in the same migration. Time-partitioned monthly.

```sql
err_services(
  id uuid PK default gen_random_uuid(),
  name text UNIQUE not null,
  kind text not null,                        -- 'frontend'|'edge_fn'|'worker'|'db'|'scraper'
  owner_team text not null,
  environment text not null,
  cardinality_budget int not null default 50000,
  quota_per_minute int not null default 1000,
  active boolean default true,
  created_at timestamptz default now()
);

err_stacktraces(
  hash text PRIMARY KEY,
  frames jsonb not null,                     -- [{file, function, line, col, in_app, symbol}]
  language text,
  created_at timestamptz default now()
);

err_events(
  id bigserial PK,
  captured_at timestamptz not null,
  received_at timestamptz not null default now(),
  service_id uuid REFERENCES err_services(id),
  environment text not null,
  deployment_version text,
  severity text not null,                    -- info|warning|error|critical|fatal
  category text not null,
  fingerprint text not null,
  message text not null,
  exception_type text,
  stacktrace_hash text REFERENCES err_stacktraces(hash),
  breadcrumbs jsonb default '[]',
  tags jsonb default '{}',
  request jsonb,                             -- {method, route, status, latency_ms}
  user_context jsonb,                        -- {id_hash, org_id, plan}
  trace_id text, span_id text, request_id text,
  correlation jsonb default '{}',            -- deploy_id, incident_id, group_id
  UNIQUE (fingerprint, id)
) PARTITION BY RANGE (captured_at);

err_groups(
  id uuid PK default gen_random_uuid(),
  fingerprint text UNIQUE not null,
  title text not null,                       -- derived; editable
  service_id uuid REFERENCES err_services(id),
  module text,                               -- billing|auth|storage|...
  severity text not null,
  category text not null,
  status text not null default 'unresolved', -- unresolved|acknowledged|resolved|ignored
  first_seen_at timestamptz not null,
  last_seen_at timestamptz not null,
  event_count bigint not null default 0,
  user_count bigint not null default 0,
  release_first_seen text,
  release_last_seen text,
  assigned_team text, assigned_user_id uuid,
  resolution text, resolution_reason text,
  resolved_at timestamptz, resolved_by uuid,
  updated_at timestamptz default now()
);

err_group_daily(                             -- rollup for trend charts
  group_id uuid REFERENCES err_groups(id),
  day date,
  event_count bigint,
  user_count bigint,
  PRIMARY KEY (group_id, day)
);

err_incidents(
  id uuid PK default gen_random_uuid(),
  title text not null,
  severity text not null,
  priority text not null,                    -- P1..P5
  status text not null,                      -- detected|triaged|mitigated|resolved|closed
  impact jsonb,                              -- {users, revenue_cents, requests}
  detected_at timestamptz not null default now(),
  acknowledged_at timestamptz, mitigated_at timestamptz,
  resolved_at timestamptz, closed_at timestamptz,
  assigned_team text, assigned_user_id uuid,
  linked_group_ids uuid[] default '{}',
  timeline jsonb default '[]',               -- append-only entries (also mirrored in err_incident_timeline)
  postmortem_id uuid,
  created_by uuid, updated_at timestamptz default now()
);

err_incident_timeline(
  id bigserial PK,
  incident_id uuid REFERENCES err_incidents(id),
  at timestamptz default now(),
  actor_id uuid,
  kind text,                                 -- 'state_change'|'comment'|'assignment'|'action'|'link'
  payload jsonb not null
);

err_rca(
  id uuid PK, incident_id uuid REFERENCES err_incidents(id),
  summary text, contributing_factors jsonb,
  timeline jsonb, corrective_actions jsonb,  -- [{action, owner, due, status}]
  created_by uuid, created_at timestamptz default now(),
  updated_at timestamptz default now()
);

err_alerts(
  id uuid PK, rule_id uuid,
  fingerprint text,
  status text,                               -- firing|acknowledged|resolved
  fired_at timestamptz, ack_at timestamptz, resolved_at timestamptz,
  assigned_user_id uuid, assigned_team text,
  payload jsonb, timeline jsonb default '[]'
);

err_alert_rules(
  id uuid PK, name text, expression jsonb,   -- {kind:'new_group', filters:{...}} | {kind:'rate', ...}
  severity text, owner_team text, runbook_url text,
  enabled boolean default true
);

err_recovery_actions(
  id uuid PK, incident_id uuid REFERENCES err_incidents(id),
  kind text,                                 -- 'rollback'|'flag'|'config'|'restart'|'external'
  reference text,                            -- deploy id, flag key, ticket id
  performed_by uuid, performed_at timestamptz default now(),
  outcome text
);

err_categories(
  slug text PK, name text, description text, default_severity text
);

err_reports(
  id uuid PK, kind text, params jsonb, status text,
  storage_uri text, checksum text,
  requested_by uuid, generated_at timestamptz, size_bytes bigint
);

err_audit(
  id bigserial PK, actor_id uuid, action text,
  entity_type text, entity_id text,
  before jsonb, after jsonb, at timestamptz default now(), reason text
);
```

**Indexes**:
- `err_events (captured_at DESC)` per partition; `(fingerprint, captured_at DESC)`; GIN on `tags`, `correlation`.
- `err_groups (status, last_seen_at DESC)`, `(service_id, last_seen_at DESC)`, `(assigned_team, status)`.
- `err_incidents (status, priority, detected_at DESC)`.
- BRIN on `err_events.captured_at`.
- Full-text GIN on `err_events.message` and `err_groups.title` for `/search`.

Partitioning: monthly on `err_events`. Detach + archive at retention.

---

## 12. Folder Structure

```
supabase/functions/err/                       # edge functions per capability
src/modules/error-analytics/
  controllers/           # HTTP handlers → services
  services/              # use cases: ingest, group, classify, incident, alert
  repositories/          # DB access; only layer with Supabase client
  entities/              # domain types + invariants
  dto/                   # request/response contracts
  validators/            # Zod schemas, envelope validation
  middleware/            # auth, RBAC, rate limiting, idempotency, source auth
  collectors/            # per-source ingest adapters
    browser/             # beacon envelope
    otlp/                # exception spans → ErrorEvent
    db/                  # pg log scraper
    provider-webhooks/   # Stripe/Paddle/AI/etc.
  classification/        # rules engine, taxonomies, reclassifier
  incidents/             # state machine, escalation, timeline, RCA
  alerts/                # rule evaluator, dedup, delivery routing
  reports/               # weekly digest, incident report, compliance export
  events/                # outbound publisher + inbound event adapters
  routes/                # route table + versioning
  config/                # taxonomies, PII patterns, alert rule schemas, retention
  tests/                 # unit + integration + chaos
shared/
  pii/                   # scrub library (email, token, card, IP hashing)
  fingerprint/           # canonicalizers, stack normalization
  otel/                  # correlation utilities
  audit/                 # audit writer
```

Repositories are the only DB seam. Collectors are the only translation surface. PII scrubbing lives in `shared/pii` — no ad-hoc regex in collectors.

---

## 13. Validation Rules

- **ErrorEvent**: schema-validated; `message` ≤ 8 KB; `breadcrumbs` ≤ 50 entries × 2 KB; `tags` keys allow-listed; `severity` and `category` in enum.
- **StackTrace**: ≤ 200 frames; each frame ≤ 1 KB; frames must be structured (no free-text blobs).
- **IncidentData**: title 1–200 chars; severity in enum; priority derived from severity × impact (recomputed on impact change).
- **Severity Levels**: strict enum; promotion audited.
- **Categories**: must exist in `err_categories`; unknown routed to `unclassified` with alert.
- **Alerts**: rule expression schema-validated; `for` and `window` bounded (30 s ≤ x ≤ 24 h).
- **Metadata**: max 40 tag keys per event; total payload ≤ 64 KB (else truncated with marker).
- **Environment Information**: must be one of registered envs; unknown env rejected in production.

---

## 14. Security

- **Sensitive Data Protection**: no request bodies stored by default; opt-in per route with allow-list of fields.
- **PII Redaction**: run at ingest — emails, phones, tokens (JWT / api key patterns), card-like numbers, IPs (hash w/ daily salt). Configurable per env.
- **RBAC Integration**: `has_permission(uid, slug)` SECURITY DEFINER.
- **Organization Isolation**: RLS ensures tenants see only their org events; cross-tenant only with `err.read.global`.
- **Secure Error Reports**: exports pass through PII scrubber; PII-inclusive exports gated by `err.export.pii` + audited.
- **Audit Logging**: mutations (assignment, status, resolution, rule change, PII-export) in `err_audit`.
- **Rate Limiting**: browser ingest per-IP + per-session; OTLP per-source quota; alert delivery rate-limited to prevent storms.
- **OWASP**: strict input validation, output encoding, no dynamic SQL, signed URLs for downloads, CSRF-safe, CORS locked, source authentication on ingest.

Threat model considerations:
- **Log injection**: normalize newlines, strip ANSI, limit sizes.
- **Data poisoning**: rate limits + source auth + fingerprint quota per source.
- **Stack pollution**: reject stack frames with paths outside allow-list root (per service).

---

## 15. Performance

- **Asynchronous Processing**: ingest returns 202 immediately after queueing; heavy work happens in worker.
- **Error Sampling**: 100% for `error`+; sampled for `warning`/`info` at high volume; always keep first N of new groups.
- **Caching**: group counts and dashboard summaries cached (60 s TTL); ETag on read endpoints.
- **Queue Processing**: dedicated worker path for ingest → grouping → alert; backpressure surfaces via 202 with retry-after.
- **Database Indexing**: covering indexes for common filters `(status, last_seen_at)`; GIN for tags; full-text for search.
- **Time-Series Partitioning**: monthly on `err_events`; auto-create ahead 7 days.
- **Compression**: TOAST on jsonb; move stack traces to dedup table (`err_stacktraces`) so events reference a hash.
- **Query Optimization**: mandatory `EXPLAIN` for queries > 1M rows; avoid `SELECT *` on events; use group table for lists.

Targets:
- Ingest sustained 10k events/sec; p95 ingest ack < 100 ms.
- Group dashboard p95 < 400 ms at 100M events.
- New-group alert latency < 30 s from first capture.

---

## 16. Monitoring

Self-monitoring (meta-metrics into Performance Metrics module):
- `err.ingest.rate`, `.rejected{reason}`, `.pii_scrub_hit_rate`.
- `err.grouping.new_groups`, `.merge_rate`, `.regressions`.
- `err.alerts.fired`, `.acked_within_sla`, `.storm_suppressed`.
- `err.incidents.open`, `.mttr_p95_seconds`, `.mttd_p95_seconds`.
- `err.system.availability`, `err.api.latency_p95`.
- Data quality: `err.classification.unclassified_rate`.

Alerts:
- Ingest lag > 2 min → page.
- PII scrubber failure rate > 0 → page (security).
- Unclassified rate > 5% → warn (rule gap).
- Alert delivery failure > 1% → warn.

---

## 17. Logging & Auditing

Streams (structured JSON, correlation-id propagated):
- **Application logs** — context around events (bounded, on-demand).
- **Error logs** — ingest decisions, drops, scrubs.
- **Incident logs** — state transitions, assignments.
- **Alert logs** — fires, dedups, deliveries, silences.
- **Security logs** — RBAC denials, ingest abuse, PII exposure attempts.
- **Access logs** — every read of PII-inclusive data.
- **Audit logs** (`err_audit`) — mutations with actor + before/after.
- **Compliance logs** — SOX/SOC2-relevant lifecycle (incident close, RCA sign-off) with immutable tier.

Retention: logs 90 d hot, 400 d warm, 7 y cold. Audit + compliance 10 y.

---

## 18. Event-Driven Architecture

**Consumed**:
- OTLP exception spans.
- Browser beacons.
- `deployment.*` events (for correlation windows).
- `payment.failed`, `billing.webhook.signature_invalid`, `storage.upload.failed`, `ai.model.error` (for source-specific incidents).

**Published** (`error.*` / `incident.*`):
| Event | Payload highlights | Consumers |
|---|---|---|
| `error.captured` | group_id, severity, service, environment | debug channel |
| `error.new_group` | group_id, first_seen, severity, sample | alert engine, on-call |
| `error.regression` | group_id, was_resolved, deploy_id | on-call, release manager |
| `incident.created` | incident_id, severity, priority, impact | Notifications, Admin, status page |
| `incident.escalated` | incident_id, from_tier, to_tier | Notifications |
| `incident.resolved` | incident_id, duration, resolution | Notifications, SLO tracker |
| `alert.triggered` | alert_id, rule, fingerprint | Notifications |
| `alert.acknowledged` | alert_id, actor | Notifications, timeline |
| `rca.published` | incident_id, postmortem_uri, actions | Notifications, knowledge base |
| `deployment.failed` | deploy_id, error_group_ids | release manager, auto-rollback |
| `recovery.completed` | incident_id, action_id | health check, close pipeline |

Delivery: transactional outbox → dispatcher → subscribers. At-least-once, idempotent by event id.

---

## 19. Integration Strategy

| Module | Integration |
|---|---|
| **Dashboard** | Consumes err APIs; embeds widgets (open incidents, top groups, error rate) |
| **Performance Metrics** | Cross-links: `trace_id` / `request_id`; error rate is a first-class SLI |
| **Usage Analytics** | Session correlation on browser errors; impact estimation |
| **Users** | Actor for incidents / assignments; RBAC subject; hashed user_id in event context |
| **Organizations** | Tenant scope; per-org error dashboards; impact metric |
| **Teams** | Ownership routing target; assignment; escalation |
| **Storage** | Source (upload errors, provider errors) and consumer (postmortem artifact storage) |
| **Billing** | Source (webhook/checkout errors); impact estimation (revenue-at-risk) |
| **Administration** | Global views, rule management, PII configuration, resolution overrides |
| **Notifications** | Delivery pipe (email, in-app, webhook, Slack/PagerDuty later) |
| **Future AI Platform** | Source (model/gateway errors); consumer of AI-assisted RCA suggestions |

Contract per source: envelope schema, fingerprint recipe hints, allow-listed tags, cardinality budget, owner team. Enforced at CI.

---

## 20. Testing Strategy

- **Unit tests** — PII scrubber, fingerprint canonicalization, classification rules, state machine transitions.
- **Integration tests** — ingest → group → alert → incident on ephemeral DB.
- **Error collection tests** — SDK fixtures (browser + backend) → correct group + severity + PII-free.
- **Alert tests** — synthetic events fire correct rules with correct dedup; storm suppression works.
- **Incident workflow tests** — every state transition + escalation timer + assignment path.
- **Performance tests** — dashboard latency at defined data volumes; ingest throughput.
- **Security tests** — RLS coverage per role; PII leak fuzzing; ingest abuse (rate + payload cap).
- **Regression tests** — snapshot diff of grouping decisions on curated fixture per release (prevents silent regrouping).
- **Chaos engineering** — inject upstream failures, DB timeouts, worker crashes; assert incidents open + alert delivery.

Coverage gates: 90% lines on services + repositories; 100% on PII + fingerprint modules.

---

## 21. Scalability

- **Billions of events** — monthly partitioning + cold archive + ClickHouse/Sentry mirror path when Postgres > 500 GB.
- **Millions of users** — hashed user_id in events; user impact aggregated at group level.
- **Enterprise customers** — dedicated incidents; contractual SLA thresholds encoded per customer.
- **Multi-tenant** — RLS + org_id label; cross-tenant reads gated.
- **Global regions** — region label; regional ingest endpoints; regional retention where required.
- **Horizontal scaling** — stateless edge functions; multiple ingest instances behind LB.
- **Distributed processing** — future Kafka topic for events; worker pool for grouping + alerting.
- **Microservices migration** — module boundaries drawn so ingest, grouping, alerting, incident are independently deployable.

Migration triggers in `error-analytics/config/scalability-triggers.md`.

---

## 22. Common Anti-Patterns (and how to avoid them)

| Anti-pattern | How to avoid |
|---|---|
| Logging sensitive data | PII scrubber runs pre-persist; deny-listed patterns; audit any bypass |
| Duplicate error records | Fingerprint at ingest; group upsert; per-window dedup |
| Poor error categorization | Rules engine with owner + review; unclassified rate monitored |
| No error fingerprinting | Deterministic fingerprint from `type + top in-app frames + canon message` |
| Ignoring warning events | Warnings surface as trends; regression detector escalates when they change |
| Weak alert rules | Multi-signal rules (rate + baseline + user impact); dedup + storm suppression |
| No incident tracking | Automatic incident creation on `critical`; state machine enforces lifecycle |
| No root cause analysis | Postmortem required for P1/P2; RCA linked to incident; corrective actions tracked to closure |
| Alert storms | Fingerprint-based dedup, rolling window, umbrella incidents |
| Cardinality explosion | Tag allow-list, quota per source, cardinality budget per service |
| Silent regrouping | Fingerprint version pinned; changing recipe creates new groups with `supersedes` link |
| Stale severity | Severity re-evaluated by nightly reclassifier; manual overrides audited |

---

## 23. Enterprise Best Practices

- **Error management**: one place, one language, one fingerprint definition; developer SDK is a library, not copy-paste.
- **Incident response**: runbook per rule; four-eyes on `wontfix`; postmortem SLA per priority; blameless.
- **Observability**: shared correlation IDs across errors, logs, traces, metrics; RCA page is one click from an alert.
- **Security**: PII scrub is a security control, not a nice-to-have; scrubber failures page security.
- **Performance**: async ingest, sampled reads, materialized dashboards, deduplicated stack storage.
- **Scalability**: aggregate-first (events → group daily rollups); raw events only for drill-down.
- **Maintainability**: taxonomies + alert rules version-controlled; PR-reviewed like code.
- **Developer experience**: typed SDK; local dev captures errors to a dev endpoint; PR annotations for new groups.
- **Operational excellence**: quarterly game days; audit of alert quality (noise, actionability, escalation paths).
- **SRE**: SLOs on error rate + MTTD + MTTR; error budgets drive ship/freeze decisions.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1–3)
- Objectives: envelope schema, ingest for browser + backend, storage, RLS + GRANTs, PII scrubber.
- Deliverables: `err_events`, `err_groups`, `err_stacktraces`, `err_services`; `/ingest/browser`, `/ingest/otlp`; PII library; basic dashboard.
- Priority: P0. Complexity: L.
- Validation: ingest 1M events/day; PII scrub verified on adversarial fixtures; new-group alert path exercised.

### Phase 2 — Grouping + Search + Trends (Weeks 4–5)
- Objectives: deterministic fingerprinting, group rollups, search, timeline.
- Deliverables: fingerprint module, `err_group_daily`, `/search`, `/timeline`; group detail page.
- Priority: P0. Complexity: M.
- Validation: grouping fixture snapshot stable; regression alert fires on resolved-then-reappear.

### Phase 3 — Alerts + Notifications (Weeks 6–7)
- Objectives: rule engine, evaluator, dedup, Notifications integration.
- Deliverables: `err_alert_rules`, `err_alerts`, evaluator loop, delivery routing.
- Priority: P0. Complexity: M.
- Validation: synthetic breach → alert → notification within 30 s; storm suppression validated.

### Phase 4 — Incidents + Timeline + Assignment (Weeks 8–10)
- Objectives: incident state machine, timeline, assignment, escalation.
- Deliverables: `err_incidents`, `err_incident_timeline`; incident UI; escalation timers.
- Priority: P0. Complexity: L.
- Validation: state transitions enforced; unacked P1 escalates through 3 tiers.

### Phase 5 — Correlation + Deployment Overlay (Weeks 11–12)
- Objectives: deploy overlay, trace/request drill-down, correlated perf signals.
- Deliverables: correlation service, RCA-lite view.
- Priority: P1. Complexity: M.
- Validation: post-deploy regression detected within 30 min.

### Phase 6 — RCA + Postmortems + Recovery Actions (Weeks 13–14)
- Objectives: structured postmortems, corrective action tracking, recovery actions.
- Deliverables: `err_rca`, `err_recovery_actions`; postmortem UI; action-follow-up jobs.
- Priority: P1. Complexity: M.
- Validation: postmortem required for P1/P2; corrective actions closed with due dates.

### Phase 7 — DB / Infra / 3P adapters (Weeks 15–16)
- Objectives: DB error scraper, provider webhook adapters (Stripe, Paddle, AI Gateway).
- Deliverables: adapters + tests; provider-scoped dashboards.
- Priority: P1. Complexity: M.
- Validation: known injected DB error groups match `postgres_logs`; provider webhook errors appear as first-class groups.

### Phase 8 — Baselines + Anomaly Alerts (Weeks 17–19)
- Objectives: rolling baselines per group; spike/drift alerts; user-impact estimation.
- Deliverables: baseline job; anomaly evaluator; impact calculator.
- Priority: P1. Complexity: L.
- Validation: known-bad periods flagged; false-positive rate < 5% on curated set.

### Phase 9 — AI-assisted RCA + Warehouse + Sentry mirror (Weeks 20+)
- Objectives: LLM RCA suggestions; nightly warehouse export; optional Sentry-envelope mirror.
- Deliverables: RCA suggester, warehouse sync, mirror connector.
- Priority: P2. Complexity: L.
- Validation: RCA suggestion accepted rate tracked; warehouse round-trip verified.

---

## 25. Future Readiness

- **AI-Assisted Root Cause Analysis** — RCA suggester takes group + correlated signals + past incidents → hypothesis with citations; human-in-the-loop by default.
- **Predictive Failure Detection** — leading indicators (memory drift, latency creep) trigger pre-alerts before user impact.
- **Automated Incident Classification** — priority + owner suggested from group similarity, impact, service catalog.
- **Intelligent Alert Prioritization** — ML ranks noise vs actionable using historical ack/resolution outcomes.
- **Distributed Tracing Integration** — `trace_id` already propagated; when trace storage lights up, error → trace waterfall is one click.
- **Self-Healing Workflows** — playbook engine: on `error.new_group` matching known signature → run remediation (rollback, flag flip) with approval gates.
- **Multi-Cloud Observability** — source abstraction lets AWS/GCP/Azure exporters plug in; region label present.
- **Enterprise Incident Management** — status pages, customer-specific incident visibility, SLA credit calculations from resolved incidents.
- **Compliance Reporting** — SOC2/ISO evidence packs generated from incidents + RCAs + audit logs.
- **Future AI Infrastructure Monitoring** — AI Gateway errors (safety refusal, quota, model timeout) adopt the source contract with a `ai` category and dedicated dashboards.

---

### Cross-cutting compliance with project invariants
- Roles never on `profiles`; permissions via `has_permission(user_id, slug)`.
- Every new `public.err_*` table ships with `GRANT` + `ENABLE ROW LEVEL SECURITY` + policies in the same migration.
- All time in UTC (`timestamptz`); formatting at the edge.
- All list endpoints paginate.
- All mutation endpoints idempotent via `Idempotency-Key`.
- All background jobs re-entrant with `last_run_at` + `last_error`.
