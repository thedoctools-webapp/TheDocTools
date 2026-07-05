# 00i. Logging Architecture Blueprint

Owner: Principal Architecture | SRE | Security
Audience: Senior engineers, tech leads, SRE, security, on-call, compliance
Horizon: 2026 -> 2030
Stack of record: React 18 + TypeScript 5 (frontend) | Supabase (Postgres 15, PostgREST, GoTrue, Edge Functions on Deno, Storage) | Sentry + PostHog | Vercel | Future: Redis, Queue Workers, Kubernetes, Grafana + Prometheus + Loki/Tempo

Sibling docs:
- [README.md](./README.md) | module index and cross-cutting invariants
- [00-project-initialization.md](./00-project-initialization.md)
- [00b-environment-config-management.md](./00b-environment-config-management.md)
- [00c-database-layer.md](./00c-database-layer.md)
- [00d-database-model-architecture.md](./00d-database-model-architecture.md)
- [00e-service-layer.md](./00e-service-layer.md)
- [00f-rest-api.md](./00f-rest-api.md)
- [00g-validation-architecture.md](./00g-validation-architecture.md)
- [00h-exception-handling.md](./00h-exception-handling.md)

This blueprint defines platform-wide logging: what is captured, how it is shaped, where it travels, how long it lives, who can read it, and how it powers debugging, security, compliance, and operational excellence.

---

## 1. Logging Overview

### 1.1 Purpose
Provide durable, structured, correlated evidence of every meaningful event across the platform so engineers can debug, SRE can operate, security can investigate, and compliance can attest.

### 1.2 Objectives
- Single log schema across all layers, environments, and regions.
- Correlation across frontend, edge, service, DB, jobs, and third parties.
- Zero PII/secret leakage by construction.
- Predictable retention aligned to legal and cost constraints.
- Cheap to write, cheap to query, cheap to alert on.

### 1.3 Business value
Lower MTTR, fewer escalations, audit-ready posture for SOC2/GDPR/ISO27001, higher enterprise trust, faster incident comms.

### 1.4 Engineering value
Consistent debugging surface, faster onboarding, reproducible incidents, data-driven refactors, safer releases.

### 1.5 Why centralized logging is critical
Distributed systems fail in unpredictable combinations. Without a single correlated stream, incidents are guesswork. Centralization is what turns "the site was slow" into a repeatable root-cause analysis with timestamps and blast radius.

### 1.6 Logging lifecycle
`Emit` -> `Enrich` (context, correlation) -> `Scrub` (PII/secrets) -> `Buffer` (async, non-blocking) -> `Ship` (transport) -> `Sink` (Sentry / PostHog / DB / Vercel logs / future Loki) -> `Index` -> `Retain` -> `Archive` -> `Delete`.

---

## 2. Logging Architecture

Logging is a cross-cutting concern. Each layer emits what only it knows, tagged with correlation ids so the whole story reconstructs downstream.

| Layer | What it logs | Sink |
|---|---|---|
| Frontend | Page views, user actions, client errors, web vitals, network failures | PostHog (product), Sentry (errors) |
| API (edge) | Request start/end, status, latency, size, principal, tenant, route, version | Vercel/Supabase edge logs -> future Loki |
| Middleware | Auth outcome, rate-limit hits, idempotency reuse, size rejections | Edge logs |
| Controllers | Bound DTO summary, validation outcome, mapped domain errors | Edge logs + Sentry (error+) |
| Service | Use-case start/end, decisions taken, business errors, retries | Edge logs |
| Repository | Query name, duration, rowcount, SQLSTATE on failure | Edge logs + Postgres logs |
| Database | Slow queries, connection events, migrations, RLS denials, deadlocks | Supabase Postgres logs |
| Storage | Uploads/downloads, signed-URL issue, virus-scan outcome | Edge logs + `audit_logs` |
| Authentication | Sign-in success/failure, MFA, token refresh, session revoke | GoTrue auth logs + `audit_logs` |
| Authorization | Permission checks (denies always; grants sampled), ownership fails | `audit_logs` + Sentry breadcrumb |
| Background jobs | Job start/end, attempts, outcome, dead-letter | Edge logs + `service_logs` |
| Scheduled tasks | Trigger, duration, drift, last_error | `service_logs` |
| External APIs | Adapter call start/end, upstream status, retries, breaker state | Edge logs + PostHog counters |
| Infrastructure | Deploys, rollbacks, config changes, feature-flag flips | Vercel/Supabase events + `audit_logs` |

Rule: **every log line carries correlation ids and layer identity**. No log is written without a formatter.

---

## 3. Logging Categories

| Category | When to use | Retention hint |
|---|---|---|
| Application logs | Normal request/service flow at `info` | 30 days |
| System logs | Boot, config load, dependency probes | 30 days |
| Audit logs | Security-relevant state changes (role grants, admin actions, data exports) | 7 years |
| Activity logs | User-visible history (post published, file uploaded) | 2 years |
| Security logs | Authn/authz failures, abuse, tamper detection | 1 year hot + 5 years cold |
| Authentication logs | Sign-in, sign-out, refresh, MFA, revoke | 1 year |
| Authorization logs | Permission denials, ownership failures, RLS blocks | 1 year |
| API logs | Every request/response envelope metadata | 30-90 days |
| Database logs | Slow queries, migrations, deadlocks, connection churn | 30 days |
| Performance logs | Latency histograms, DB timing, cache hit rate | 90 days (metrics) |
| Error logs | All `error+` events with cause chain | 90 days hot + 1 year cold |
| Debug logs | Dev-only, gated by flag | Local / off in prod |
| Background job logs | Runs, attempts, outcomes | 90 days |
| Integration logs | Every external call + outcome | 90 days |
| Deployment logs | Releases, rollbacks, migration outcomes | 2 years |

Retention above is a default; multi-tenant/enterprise contracts can override upward.

---

## 4. Logging Levels

Aligned to syslog severities, mapped to a small runtime enum.

| Level | When | Action |
|---|---|---|
| `trace` | Very fine-grained development traces | Dev only; off in prod |
| `debug` | Diagnostic detail during development | Non-prod; feature-flag gated in prod |
| `info` | Normal, expected operations | Always on |
| `notice` | Notable but non-problem (deprecation used) | Always on |
| `warning` | Recoverable/expected failures (validation, retry) | Always on; alert on rate |
| `error` | Unexpected failure impacting one operation | Always on; Sentry event |
| `critical` | Failure impacting many users or a subsystem | Page on-call |
| `alert` | Immediate action required (data corruption risk) | Page + incident opened |
| `emergency` | Platform unusable | Page + comms + war room |

Escalation: `warning` rate > baseline * 5 -> `error`; sustained `error` -> incident; `critical`+ pages within 5 min.

---

## 5. Log Structure

Every log line is JSON. Mandatory fields are required at write time; extra fields go under `context`.

| Field | Type | Description |
|---|---|---|
| `ts` | ISO 8601 UTC | Emission timestamp (UTC always). |
| `level` | enum | See section 4. |
| `event` | dot.case string | Stable event name (`auth.sign_in.success`, `api.request.completed`). |
| `msg` | string | Human-readable summary; safe (no PII/secrets). |
| `user_id` | uuid? | Authenticated principal id, if any. |
| `session_id` | uuid? | GoTrue session id. |
| `request_id` | ulid | Per-request id, generated at edge. |
| `correlation_id` | ulid | End-to-end id across systems (propagated). |
| `trace_id` | hex | OpenTelemetry trace id (future / edge-generated). |
| `span_id` | hex | OpenTelemetry span id. |
| `tenant_id` | uuid? | Workspace/tenant scope. |
| `module` | string | Bounded context (`cms`, `auth`, `billing`). |
| `service` | string | Logical service or edge function name. |
| `layer` | enum | `frontend|edge|controller|service|repository|db|job|integration`. |
| `endpoint` | string? | Route pattern (`/api/v1/blog-posts/:id`). |
| `method` | string? | HTTP method. |
| `status` | number? | HTTP status. |
| `duration_ms` | number? | Elapsed time. |
| `ip` | string? | Client IP (hashed in prod). |
| `ua` | string? | User agent (truncated). |
| `env` | enum | `dev|preview|staging|prod`. |
| `region` | string | Deployment region. |
| `version` | string | Build/commit sha. |
| `code` | string? | Error code slug from the registry (see 00h). |
| `error` | object? | `{name, code, cause_chain[]}` | no stack in prod responses. |
| `stack` | string? | Present only in non-prod OR routed to Sentry only. |
| `context` | object? | Free-form structured extras (bounded size). |

Field rules:
- No field is optional silently | either present or explicitly `null`.
- `context` capped at 8KB per event; oversize truncated and marked.
- `ip` stored as SHA-256 with per-tenant salt in prod.

---

## 6. Folder Structure

```
src/logging/
  logger/               # Logger factory, level gating, context binding (childLogger)
  formatters/           # JSON formatter, dev pretty printer, PII scrubber
  transports/           # console (stdout), sentry, posthog, db (audit/service), future loki/otlp
  middleware/           # Edge middleware: request-id, correlation, request/response logging
  audit/                # Audit log helpers (writes to public.audit_logs)
  activity/             # Activity feed helpers (user-visible history)
  security/             # Security event helpers + severity mapping
  monitoring/           # Metric emitters, counters, histograms
  config/               # Per-env log config, sampling policy, redaction lists
  helpers/              # withSpan(), withCorrelation(), safeStringify()
  shared/               # Types: Level, LogEvent, Context, Redactor
  constants/            # Event name registry, retention constants
```

Folder responsibilities:
- **logger/** | one entry point; forbid `console.log` in `src/` via lint.
- **formatters/** | single JSON shape + scrubber; the only place fields are serialized.
- **transports/** | pluggable sinks; adding a sink never changes call sites.
- **middleware/** | assigns/propagates ids and emits API access logs.
- **audit/** | writes to `public.audit_logs` via `log_audit()` SECURITY DEFINER function.
- **activity/** | user-visible history separate from operational logs.
- **security/** | wraps severity, mandatory audit write, alert routing.
- **monitoring/** | counters/histograms consumed by PostHog and future Prometheus.
- **config/** | environment-scoped level + sampling + redaction rules.

---

## 7. Correlation & Traceability

- **request_id**: ULID generated at edge if absent; echoed via `X-Request-Id`.
- **correlation_id**: propagated inbound (accepted from trusted clients) or derived from `request_id`; passed to every downstream call and every log.
- **trace_id / span_id**: OpenTelemetry-compatible ids issued at edge; future OTLP transport ships spans to Tempo/Grafana.
- **session_id**: from GoTrue session, attached to authenticated logs.
- **causation_id**: for async jobs and events; each event names the event that caused it, enabling saga reconstruction.
- **user journey tracing**: PostHog session replay id joined to server logs via `correlation_id` set as a super-property client-side.

Propagation contract: every outbound HTTP call includes `X-Request-Id`, `X-Correlation-Id`, `traceparent` headers. Every job carries the originating `correlation_id` in its payload.

---

## 8. Audit Logging

Audit logs are the immutable record of who did what to what and when. Written via the `log_audit()` SECURITY DEFINER function to `public.audit_logs`, append-only, tenant-scoped.

Audit surface:

| Domain | Audited actions |
|---|---|
| Authentication | Sign-in success/failure, MFA enable/disable, password change, session revoke |
| Authorization | Role grant/revoke, permission grant/revoke, impersonation start/end |
| User management | Create, update (diff), delete, email/verification changes |
| Role changes | User_roles inserts/deletes |
| Permission changes | role_permissions edits, permissions catalog changes |
| Content changes | CMS publish/unpublish, delete, restore |
| Settings | Site settings updates, feature flag flips |
| Administrative actions | Admin panel actions, data exports, bulk operations |
| File operations | Upload, delete, share, signed-URL issue for restricted files |
| Billing (future) | Plan change, invoice creation, refund, payment method change |
| Marketplace (future) | Listing publish, purchase, payout, dispute |

Retention: **7 years** for audit_logs, archived via `archive_old_audit_logs()` after 90 days to `audit_log_archives` (cold storage). Never editable, never deletable through app paths | only lifecycle jobs may archive.

---

## 9. Security Logging

Every security-relevant event is logged with `level >= warning`, includes principal + IP + UA + `code`, and writes an audit entry.

| Event | Fields |
|---|---|
| Failed login attempts | reason, principal (if known), ip_hash, ua, streak |
| Permission violations | route, slug, principal, resource_id |
| Suspicious requests | rule, signature, ip_hash |
| Rate limit violations | bucket, principal/ip, threshold, window |
| CSRF events | route, referer_hash, action |
| XSS attempts | field, sanitizer_verdict, sample_hash |
| SQL injection attempts | field, sanitizer_verdict, sample_hash |
| API abuse | pattern, throttle_action |
| Configuration changes | actor, before/after diff, scope |
| Secret access | which secret, actor, purpose |

Alerts: any streak/threshold breach fans out to security on-call. IP block/temporary suspend actions are themselves audited.

---

## 10. API Logging

Every request emits one `api.request.completed` log at the edge:

- `request_id`, `correlation_id`
- `route` (pattern), `method`
- `status`, `duration_ms`
- `request_bytes`, `response_bytes`
- `principal_id`, `tenant_id`, `api_key_prefix?`
- `api_version` (URI + `Accept-Version` header)
- `ip_hash`, `ua`
- `rate_limit_bucket`, `rate_limit_remaining`
- `outcome` (`ok|client_error|server_error`)
- `error.code` when applicable

Sampling: 100% for 4xx/5xx; adaptive for 2xx (default 100%; downshift under load).

---

## 11. Database Logging

- **Slow queries**: Postgres `log_min_duration_statement` threshold per env (dev: 100ms, prod: 500ms); `slow_queries` view maintained.
- **Failed queries**: SQLSTATE, message (redacted), correlation via `application_name = correlation_id`.
- **Transactions**: begin/commit/rollback logged for admin/data-mutation paths.
- **Lock contention**: `pg_stat_activity` snapshots on wait > threshold.
- **Connection pool**: PgBouncer/pooler metrics (checkouts, timeouts).
- **Schema changes**: every migration writes a row to `audit_logs` + Supabase migration ledger.
- **Migrations**: pre/post state, duration, actor, outcome.

Postgres logs stream to Supabase analytics; the platform sets `application_name` per request so DB logs join to API logs by `correlation_id`.

---

## 12. Background Job Logging

Every job emits at minimum: `job.start`, `job.end` with `outcome`, `attempt`, `duration_ms`, `dead_lettered?`.

Coverage:
- Queue jobs (future workers): dequeue, execute, ack/nack.
- Scheduled jobs (pg_cron + edge cron): trigger, drift from schedule, `last_run_at`.
- File processing: bytes in/out, transform steps, scan verdict.
- Email processing: template, provider id, delivery status, bounce/complaint.
- Notifications: fanout size, per-channel outcome.
- Future workers: same contract via shared `jobHandler` (see 00h).

Dead-letter rows are logged at `warning`; retries at `info`; final failure at `error`.

---

## 13. Performance Logging

Metrics-first (histograms/counters) with logs for anomalies:

| Metric | Source |
|---|---|
| `http.server.duration_ms` | Edge middleware |
| `db.query.duration_ms{query}` | Repository wrapper |
| `job.duration_ms{job}` | Job handler |
| `cache.hit_ratio{cache}` | Cache adapter |
| `storage.op.duration_ms{op}` | Storage adapter |
| `memory.rss_mb`, `cpu.pct` | Runtime probes |
| `api.latency.p50/p95/p99` | Derived in Grafana/PostHog |
| `web.vitals{LCP,CLS,INP,TTFB}` | Frontend |

Anomaly logs fire when a metric crosses a policy threshold (see section 15).

---

## 14. Error Logging

Every thrown `AppException` (see 00h) logs via its base constructor:

- `event = 'error'`, `level` derived from severity.
- `code` from the frozen registry.
- `cause_chain` flattened as `[{name, code, msg}, ...]`.
- `retryable`, `attempt` when applicable.
- Sentry event on `error+`; PostHog counter always.

Validation failures: `warning`, no Sentry event unless rate-spikes.
Business errors: `warning`.
Infrastructure errors: `error`.
External service failures: `warning` with retry context; `error` when budget exhausted.

---

## 15. Monitoring Integration

- **Sentry**: exceptions, breadcrumbs, releases, source maps, performance transactions for critical journeys.
- **PostHog**: product analytics + counters for validation/authz/upload events + session replay linked via `correlation_id`.
- **Future Grafana + Prometheus**: histograms and counters via OTLP; dashboards per module and per tenant.
- **Future Loki/Tempo**: unified log + trace store when the workload outgrows edge/Supabase log retention.

Alerting policies (starter set):
- `critical`+ event -> page.
- 5xx rate > 1% for 5 min -> page.
- Auth failure spike (>10x baseline) -> security channel.
- Job dead-letter growth > 10/hr -> platform channel.
- DB connection saturation > 80% -> SRE channel.
- Circuit breaker open > 5 min -> page.

---

## 16. Log Retention & Archiving

| Store | Hot retention | Cold/archive | Policy |
|---|---|---|---|
| Edge/API logs (Vercel/Supabase) | 7-30 days | 90d in object storage | Rotation daily, compressed gzip |
| Sentry | 90 days | export to S3 monthly | Dedup + sampling |
| PostHog | 12 months events, 30 days replays | S3 export | Enterprise plan aligned |
| `audit_logs` | 90 days hot | archived to `audit_log_archives` (7 years) | `archive_old_audit_logs()` cron |
| `service_logs` | 90 days | drop | Table partitioned monthly |
| Postgres slow query log | 30 days | drop | Log rotation |
| Deploy/release logs | 2 years | S3 | Immutable |

Compliance overrides can extend retention per tenant contract without changing schema.

---

## 17. Privacy & Compliance

- **PII catalog**: emails, names, phone, address, IP, UA, message bodies, uploaded content. Central redaction list in `config/redactions.ts`.
- **Sensitive data**: passwords, tokens, secrets, session cookies | forbidden in any sink.
- **Masking**: emails masked to `a***@d***.com`; IPs hashed with per-tenant salt; phones to last 2 digits.
- **Redaction**: scrubber runs pre-transport on every log; unit tests assert every field.
- **GDPR readiness**: `user_id` erasure job hashes references in operational logs and removes rows in activity logs; audit_logs retained under legitimate interest, but PII fields tombstoned.
- **Compliance logging**: SOC2 CC-series controls satisfied by immutable audit_logs + access logs + change logs; export APIs available to enterprise tenants.
- **Data residency**: per-region log stores when multi-region ships; no cross-region log copies without contract permission.

---

## 18. Performance Considerations

- **Asynchronous logging**: never block a request on log I/O; batched writes to transports.
- **Buffering**: bounded in-memory buffer with backpressure and drop policy (drop `debug` first).
- **Batch processing**: log shipping in batches of N or T seconds, whichever first.
- **Non-blocking writes**: stdout writes only; sidecar/agent handles egress.
- **Sampling**: 100% for `error+`, 100% for 4xx/5xx, adaptive for 2xx and `info`; `debug` off in prod.
- **High-volume strategy**: per-tenant rate caps on log emission; overflow triggers a summarized "log storm" alert instead of drowning sinks.
- **Cost control**: sinks are budgeted; overage triggers a runbook, not silent drops.

---

## 19. Testing Strategy

| Test | Scope | Tool |
|---|---|---|
| Unit | Formatter, scrubber, level gating, redaction list | Vitest |
| Integration | Middleware attaches ids; controllers emit expected events | Vitest + supabase test db |
| Log validation | Every log line matches the JSON schema | Schema check in CI |
| Performance | Emission overhead < 0.5 ms p95; buffer under load | Vitest bench + k6 |
| Failure scenarios | Sink down -> app keeps running; buffer drains on recovery | Fault-injection |
| Security | Attempt to log PII/secrets fails scrubber tests | Vitest table tests |

CI gate: new event name must be registered in `constants/events.ts` with schema entry and retention policy.

---

## 20. Monitoring & Observability

Dashboards (per env, per tenant when applicable):

- **Error rates**: by `code`, by route, by tenant.
- **Request rates**: RPS, per route, per version.
- **Latency**: p50/p95/p99 per route, per DB query.
- **Security events**: authz denials, rate-limit hits, abuse signatures.
- **Audit events**: administrative actions, role changes, data exports.
- **Background jobs**: throughput, failure rate, dead-letter growth, lag.
- **API usage**: per-key traffic, quota consumption, top endpoints.
- **Database health**: connections, cache hit ratio, slow query top-N, replication lag.

SLOs per critical journey (sign-in, publish, upload) with error budgets tracked from log-derived metrics.

---

## 21. Common Logging Mistakes

| Mistake | Avoidance |
|---|---|
| Logging sensitive data | Central scrubber + PR-blocking unit tests + forbidden-fields list |
| Over-logging | Level discipline + sampling + per-tenant caps |
| Under-logging | Event-registry review at PR time; required events per layer |
| Missing correlation ids | Middleware assigns; lint bans manual logger creation without child logger |
| Inconsistent formats | Single formatter; direct `console.*` banned by lint |
| Blocking logging | Async transports only; sync writes only in unit tests |
| Missing context | `withContext` helper required for cross-async-boundary calls |
| Poor retention | Retention constants live in one file, reviewed quarterly with finance/legal |
| Log-and-throw duplication | Base exception logs once; upper layers re-throw without re-logging |
| PII in error messages | Message templates reviewed; scrubber double-checks |

---

## 22. Enterprise Best Practices

- **Architecture**: logging is a first-class module (`src/logging/`); no ad-hoc loggers.
- **Security**: fail-safe scrubbing, immutable audit trail, per-tenant redaction salts.
- **Observability**: correlation across all layers; OTel-compatible ids from day one.
- **Maintainability**: event registry + schema tests; adding a log is a reviewed change.
- **Scalability**: async, batched, sampled; sinks pluggable; multi-region ready.
- **Compliance**: SOC2/GDPR-aligned retention and export APIs; data-subject erasure job in place.
- **Operational excellence**: runbooks reference event names; dashboards pin to stable ids; on-call trains on log-driven incident drills.

---

## 23. Implementation Roadmap

| Phase | Objectives | Deliverables | Dependencies | Priority | Complexity |
|---|---|---|---|---|---|
| 1. Foundations | Logger, formatter, scrubber, event registry, edge middleware | `src/logging/logger`, `formatters`, `middleware`, `constants/events.ts` | 00e, 00f, 00h | P0 | Low |
| 2. Correlation | Request/correlation/trace ids at edge; propagation to service/DB | Middleware + child loggers + `application_name` binding | Phase 1 | P0 | Medium |
| 3. Audit + security | `audit_logs` writer, security event helpers, immutable retention | `audit/`, `security/` modules; archive cron | 00c | P0 | Medium |
| 4. Sinks | Sentry + PostHog + stdout transports; sampling policy | `transports/`, `config/sampling.ts` | Phase 1 | P0 | Medium |
| 5. API/DB/Job | Access logs, slow-query stream, `jobHandler` logs | Standard log lines everywhere | Phases 1-4 | P1 | Medium |
| 6. Dashboards | Sentry projects, PostHog dashboards, SLO boards | Dashboards + alert rules | Phase 5 | P1 | Medium |
| 7. Retention | Retention policies enforced; cold archive; export APIs | `archive_old_audit_logs`, S3 export | 00c | P1 | Medium |
| 8. Privacy | PII catalog, redaction tests, erasure job | Docs + tests + job | Phase 3 | P1 | Medium |
| 9. Perf hardening | Buffering, sampling, per-tenant caps, cost dashboards | Perf report + budgets | Phases 4-7 | P2 | Medium |
| 10. OTel readiness | OTel ids at edge; OTLP transport gated behind flag | Optional OTLP shipper | Phase 2 | P2 | Medium |
| 11. Future modules | Billing/Marketplace/Plugins/AI event packs | Per-module events + dashboards | Phases 1-8 | P3 | Variable |

Validation checklist per phase: events registered, schema tests green, dashboards updated, retention aligned, redaction verified.

---

## 24. Future Readiness

- **Billing** | `billing.*` events (invoice.created, payment.failed); audited state changes; PCI-safe log fields.
- **Marketplace** | `marketplace.*` events (listing.published, purchase.completed); per-seller dashboards.
- **Plugin System** | Plugin-emitted logs sandboxed and namespaced (`plugin.<id>.*`); untrusted logs rate-capped and scrubbed harder.
- **AI Modules** | `ai.*` events (prompt.submitted, run.completed, moderation.flagged); token accounting; per-provider dashboards.
- **Workflow Automation** | Saga logs correlated by `causation_id`; step-level retries and compensations logged.
- **Event-Driven Architecture** | Every event carries `correlation_id`+`causation_id`; outbox + dead-letter logs standardized.
- **Microservices** | Same schema and registry adopted per service; OTLP transport activates; central Grafana/Loki/Tempo aggregates.
- **Kubernetes** | Stdout JSON logs picked up by cluster agent (Fluent Bit) shipping to Loki; pod/labels enrich context.
- **Multi-region deployment** | `region` tag mandatory; per-region hot stores; cross-region only in aggregated cold storage with contract permission.
- **Enterprise customers** | Per-tenant log export, retention extension, dedicated dashboards, and SLA-linked alerting.
