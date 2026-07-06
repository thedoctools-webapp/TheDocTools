# Monitoring & Observability Architecture

Owner: Principal Observability & SRE Architecture
Audience: SRE, DevOps, Platform Engineering, Security, Backend Engineering
Horizon: 2026 -> 2030
Stack of record: OpenTelemetry (traces/metrics/logs SDK) | Prometheus (metrics) | Grafana (visualization) | Loki (logs) | Tempo (traces) | Jaeger (compat) | Alertmanager (routing) | Supabase Postgres (control-plane metadata) | Kafka / Redis (future stream + hot-state).

Companion to `00bl-production-deployment.md`, module 17, `00bg-notification-system`, and `00bh-audit-logs`. This document defines the observability platform in enough detail that a senior team can implement it without further architectural clarification.

---

## 1. Monitoring Platform Overview

**Purpose.** Give the organization real-time, correlated visibility into every layer of the SaaS platform so that regressions are detected before customers notice, and root cause is a query away, not an archaeology project.

**Business goals.**
- Meet the SLOs declared in module 17 with data-driven confidence.
- Reduce MTTD (< 2 min) and MTTR (< 30 min for P1) via correlated telemetry.
- Provide auditable SLA evidence to enterprise customers.
- Contain observability spend at < 10% of total infra cost.

**Technical goals.**
- One instrumentation standard: OpenTelemetry (OTel) for traces, metrics, and logs.
- Signals are correlated by `trace_id`, `tenant_id`, `deploy_id` across all stores.
- Push-based collection at the edge, pull-based (Prometheus) where scrape-friendly.
- Alerting is SLO-driven, not threshold-driven, by default.

**Responsibilities.**
- Ingest, process, store, query, and visualize metrics/logs/traces.
- Compute SLIs, error budgets, and alerts.
- Route notifications to responders and emit incidents.
- Retain telemetry per policy; export/archive for compliance.

**Module boundaries.**
- OWNS: telemetry pipeline, alert engine, dashboards, SLO computation, incident lifecycle metadata.
- DOES NOT OWN: business analytics (module 6), audit logs (module 11), user-facing notification content (module `00bg`), feature flag state (module 12).

**Integration strategy.** Instrumentation lives with the code (SDK). Collectors are shared infra. Storage backends are pluggable (OTel gives us portability). Alertmanager is the single routing plane feeding PagerDuty + Slack + email via the Notifications module.

---

## 2. Observability Domain Model

| Entity | Description | Notes |
|---|---|---|
| Metric | Numeric time series (counter, gauge, histogram) | Prometheus / OTel |
| Log | Structured event, timestamped | Loki, JSON only |
| Trace | Ordered set of spans representing a request | Tempo |
| Span | Single operation within a trace | Attributes: service, op, status, duration |
| Alert | Firing/pending/resolved condition | Backed by AlertRule |
| Alert Rule | Declarative definition of when to alert | PromQL/LogQL/traces + SLO burn |
| Dashboard | Grafana panel collection | Provisioned as code |
| Health Check | Synthetic or in-process probe result | /healthz, /readyz, blackbox |
| Incident | Grouping of one or more firing alerts + timeline | Lifecycle managed here |
| Service | Deployable unit with an SLO catalog | Registered in service catalog |
| Endpoint | Route/method exposed by a service | RED metrics attached |
| Telemetry Event | CloudEvent published on the bus | For downstream automation |
| Collector | OTel collector process | Sidecar or gateway pattern |
| Exporter | Backend-specific writer | Prom, Loki, Tempo, Kafka |
| Retention Policy | Per-signal TTL + downsampling | Cost + compliance driver |
| SLO | Objective for an SLI over a window | Documented, versioned |
| SLI | Measurable service quality indicator | Success ratio, latency percentile |
| Error Budget | 1 - SLO over window | Governs release velocity |
| Audit Record | Immutable record of admin/config changes to observability | Written to module 11 |

Invariants: every signal carries `service.name`, `service.version`, `deploy_id`, `env`, `tenant_id?`, `trace_id?`. Signals without these are dropped at the collector and counted in `telemetry.dropped.reason`.

---

## 3. Monitoring Architecture

Per-surface signal catalog:

| Surface | Metrics | Logs | Traces | Health |
|---|---|---|---|---|
| Frontend | Web Vitals (LCP, INP, CLS), route timings, JS errors | Client error breadcrumbs (sampled) | Route-level RUM traces | Boot check |
| Backend (edge fns) | RED per fn, cold starts, cost | Structured JSON | Full trace with DB spans | /healthz, /readyz |
| Database | Conn count, cache hit, replication lag, slow queries | pg logs | Query spans (auto-instrumented) | pg_isready + query probe |
| Auth (Supabase) | Auth attempt rate, MFA use, failure reasons | Auth events | Sign-in flow trace | Provider health |
| API platform | RPS per key, quota use, latency | Access logs | End-to-end | Endpoint probes |
| Workers | Job success, latency, retry, DLQ depth | Job logs | Job -> downstream spans | Heartbeat |
| Queues | Depth, oldest msg, throughput | Broker logs | Producer/consumer spans | Broker health |
| Storage | Op count, latency, error, size | Access logs | Op spans | Bucket check |
| Notifications | Sent, failed, delivery lag | Delivery logs | Send trace | Provider status |
| Billing/Payments | Charge success, webhook lag | Redacted logs | Payment flow trace | Provider health |
| Analytics | Ingest rate, rollup lag | Job logs | - | Job heartbeat |
| AI platform | Model latency, tokens, cost, provider errors | Prompt/response (redacted, sampled) | Full call chain | Provider health |
| Infrastructure | CPU, mem, disk, net, k8s pod state | Cluster logs | - | Node/pod probes |

---

## 4. Telemetry Pipeline

1. **Instrumentation**: OTel SDKs in app code (auto + manual). Frontend uses `@opentelemetry/sdk-web`. Edge functions use OTel Deno SDK. Postgres via `pg_stat_*` and `postgres_exporter`.
2. **Collection**: OTel Collector as gateway (regional). Frontend and edge fns push OTLP/HTTP. Prometheus scrapes exporters and Collector's `/metrics`.
3. **Aggregation**: Collector processors: batch, memory-limiter, resource enrichment (env, deploy_id, region), tail-based sampling for traces (keep 100% errors + slow, sample 10% baseline).
4. **Processing**: enrichment, PII scrubbing (regex + allowlist), rate-limit noisy signals, drop unknown metrics.
5. **Storage**: metrics -> Prometheus (Mimir/Thanos long-term), logs -> Loki, traces -> Tempo. All addressed by trace_id for jump-to-correlated-signal.
6. **Correlation**: exemplars link metrics -> traces; log labels carry `trace_id`; Grafana Explore stitches them.
7. **Visualization**: Grafana dashboards provisioned from Git; per-service "golden" dashboard template.
8. **Alerting**: Prometheus + Grafana-managed rules -> Alertmanager -> Notifications module -> PagerDuty/Slack.
9. **Incident creation**: Alert -> Incident controller (this module) -> `incidents` row + CloudEvent -> comms channel bootstrap.
10. **Archiving**: signals aged out per retention; audit-relevant material exported to Storage (encrypted) for 7-year retention.

---

## 5. Metrics Management

- **App metrics**: RED per endpoint (`http_requests_total`, `http_request_duration_seconds_bucket`, `http_requests_errors_total`).
- **Infra metrics**: USE (Utilization, Saturation, Errors) for CPU/mem/disk/net.
- **Business metrics**: signups, activation, MRR - captured at code level, not derived from logs.
- **Custom metrics**: registered in `monitoring/metrics/registry.yaml`; PRs require SRE review.
- **Performance metrics**: p50/p95/p99 latency histograms; cold-start durations.
- **Resource metrics**: DB connections, Redis memory, K8s HPA signals.
- **Availability metrics**: synthetic probe success ratio, blackbox exporter.
- **Capacity metrics**: rate of growth vs. headroom; feeds capacity planning.

Cardinality budget per service: 10k series baseline. Guardrail: collector rejects metrics with unbounded label values (e.g., raw `user_id`).

---

## 6. Logging Platform

- **Structured only**: JSON with mandatory keys (`ts`, `level`, `svc`, `msg`, `trace_id?`, `tenant_id?`, `deploy_id`).
- **Centralized**: Loki with tenant per environment; multi-tenant Loki labels never include high-cardinality values in indexed fields.
- **Aggregation**: OTel Collector -> Loki push API.
- **Parsing**: producers own schema; consumers parse via LogQL; no regex tricks in the hot path.
- **Indexing**: labels: `svc`, `env`, `level`, `deploy_id`. Everything else is unindexed and queried by LogQL.
- **Retention**: 30 days hot, 2 years warm (compressed object store), 7 years cold for audit-adjacent.
- **Sensitive data masking**: middleware scrubs emails, tokens, API keys, PII per shared allowlist (see `00at-file-security`).
- **Search & analysis**: LogQL in Grafana; saved queries under `monitoring/logging/queries/`; alerts on log patterns via Loki ruler.

---

## 7. Distributed Tracing

- **Request tracing**: every ingress creates or continues a trace via W3C `traceparent`.
- **Cross-service**: propagated via headers on HTTP + message metadata on Kafka.
- **Correlation IDs**: `trace_id` in every log line; `request_id` mirror for legacy tooling.
- **Trace context**: OTel baggage carries `tenant_id`, `deploy_id`, `feature_flag_variant`.
- **Latency analysis**: service map + span waterfalls in Tempo/Grafana.
- **Dependency mapping**: auto-generated from spans; freshness < 15 min.
- **Perf analysis**: p99 latency exemplars link straight to slow trace.
- **RCA**: tail-based sampling ensures error traces are always retained regardless of sampling rate.

---

## 8. Alerting Engine

- **Threshold alerts**: only for hard constraints (disk 95%, cert expiring 7d).
- **Anomaly detection**: Grafana Machine Learning / Prometheus `predict_linear` for slow burns; Phase 5 introduces ML anomaly detector.
- **Composite alerts**: `alerta`-style grouping; parent alert derived from correlated children.
- **Escalation**: PagerDuty policies per service; auto-escalate at 15 min.
- **Notification routing**: Alertmanager routes -> Notifications module -> channel-appropriate delivery.
- **Deduplication**: by fingerprint (name + labels) with 5 min window.
- **Suppression**: maintenance windows from module `00bi` auto-silence alerts scoped to the maintenance.
- **Maintenance windows**: consumed as read-only source of truth.

SLO alerts use multi-window multi-burn-rate (Google SRE workbook): fast (1h/5m) + slow (6h/30m) burn.

---

## 9. Relationships

- **Dashboard**: Grafana embedded in `/admin/observability`; role-gated.
- **Notifications** (`00bg`): sole outbound channel for alerts + incident updates.
- **Audit Logs** (`00bh`, module 11): every alert-rule/dashboard change, silence, incident state transition is audited.
- **Analytics** (module 6): overlays deploys/changes on business metrics via annotations.
- **API Platform** (module 9): exposes metrics/logs/traces per API key for self-serve debugging.
- **Administration** (module 10): admin UI for alerts, silences, incident review.
- **Maintenance Mode** (`00bi`): source of alert silences.
- **Billing**: consumes usage counters from metrics pipeline for metered billing verification.
- **AI Platform**: heavy trace instrumentation for token/cost tracking.
- **Security**: SIEM feed from audit + security logs (see `00at`).

---

## 10. REST API Architecture

Read-heavy; write endpoints are limited to config (rules, dashboards, silences, incidents).

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/obs/metrics/query` | Prometheus proxy, PromQL | `obs.read` |
| GET | `/obs/logs/query` | Loki proxy, LogQL | `obs.read` |
| GET | `/obs/traces/{trace_id}` | Tempo lookup | `obs.read` |
| GET/POST/PUT/DELETE | `/obs/alerts/rules` | Alert rule CRUD | `obs.admin` |
| GET | `/obs/alerts` | Firing/pending list | `obs.read` |
| POST | `/obs/alerts/silences` | Create silence | `obs.write` |
| GET/POST/PUT/DELETE | `/obs/dashboards` | Grafana dashboard CRUD (proxied) | `obs.admin` |
| GET/POST/PATCH | `/obs/incidents` | Incident lifecycle | `obs.write` |
| GET | `/obs/health` | Aggregate health snapshot | public (cached) |
| GET | `/obs/slo` | SLO catalog + burn | `obs.read` |
| GET/POST | `/obs/slo/objectives` | SLO CRUD | `obs.admin` |
| POST | `/obs/search` | Cross-signal search (trace-id first) | `obs.read` |
| POST | `/obs/export` | Async export job | `obs.admin` |

All endpoints: cursor pagination, `Idempotency-Key` on mutations, ETag on config resources.

---

## 11. Database Design

Postgres holds the control plane only (rules, incidents, catalog). Signals live in Prometheus/Loki/Tempo.

```sql
-- Alert rules (source of truth; synced to Prometheus)
CREATE TABLE public.alert_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  service text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('info','warning','critical')),
  expr text NOT NULL,              -- PromQL/LogQL
  for_seconds int NOT NULL DEFAULT 300,
  labels jsonb NOT NULL DEFAULT '{}',
  annotations jsonb NOT NULL DEFAULT '{}',
  runbook_url text,
  enabled boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.alert_rules TO authenticated;
GRANT ALL ON public.alert_rules TO service_role;
ALTER TABLE public.alert_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "alert_rules read for obs.read"
  ON public.alert_rules FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'obs.read'));
CREATE POLICY "alert_rules write for obs.admin"
  ON public.alert_rules FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'obs.admin'))
  WITH CHECK (public.has_permission(auth.uid(), 'obs.admin'));

-- Dashboards (metadata only; JSON lives in Grafana)
CREATE TABLE public.dashboards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  owner_team text NOT NULL,
  grafana_uid text NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Incidents
CREATE TABLE public.incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,             -- e.g. INC-20261001-0007
  title text NOT NULL,
  severity text NOT NULL,
  status text NOT NULL CHECK (status IN ('open','ack','mitigated','resolved','postmortem')),
  service text,
  opened_at timestamptz NOT NULL DEFAULT now(),
  acked_at timestamptz,
  resolved_at timestamptz,
  commander_id uuid REFERENCES auth.users(id),
  source_alerts jsonb NOT NULL DEFAULT '[]',
  timeline jsonb NOT NULL DEFAULT '[]',
  postmortem_url text
);

-- Health checks catalog
CREATE TABLE public.health_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  service text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('http','tcp','dns','synthetic')),
  target text NOT NULL,
  interval_seconds int NOT NULL DEFAULT 60,
  timeout_ms int NOT NULL DEFAULT 2000,
  enabled boolean NOT NULL DEFAULT true
);

-- Retention policies per signal type
CREATE TABLE public.retention_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  signal text NOT NULL CHECK (signal IN ('metrics','logs','traces')),
  tier text NOT NULL CHECK (tier IN ('hot','warm','cold')),
  duration interval NOT NULL,
  UNIQUE (signal, tier)
);

-- SLOs
CREATE TABLE public.slos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service text NOT NULL,
  slug text NOT NULL,
  sli_expr text NOT NULL,
  objective numeric(5,4) NOT NULL,      -- e.g. 0.9990
  window text NOT NULL,                 -- e.g. '30d'
  enabled boolean NOT NULL DEFAULT true,
  UNIQUE (service, slug)
);

-- Telemetry metadata (service catalog)
CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  owner_team text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('tier1','tier2','tier3')),
  runbook_url text,
  slack_channel text
);
```

All tables ship with GRANTs + RLS in the same migration (per project rules). Audit trigger writes to `audit_logs` on every mutation of `alert_rules`, `slos`, `health_checks`.

Indexes: `incidents(status, opened_at desc)`, `alert_rules(service, enabled)`, `slos(service)`.

---

## 12. Folder Structure

```
monitoring/
  metrics/
    registry.yaml            # allowlist + cardinality budgets
    recording-rules/         # PromQL recording rules
    exporters/               # node, postgres, blackbox configs
  logging/
    pipelines/               # OTel Collector pipelines for logs
    parsers/                 # shared JSON schemas
    queries/                 # saved LogQL queries
  tracing/
    sampling/                # tail-sampling policies
    propagators/             # header propagation configs
  alerts/
    rules/                   # PromQL/LogQL alert rules (sync source)
    routes/                  # Alertmanager routes
    silences/                # scheduled silences as code
  dashboards/
    grafana/                 # JSON dashboards, provisioned
    templates/               # golden per-service template
  collectors/
    gateway/                 # OTel Collector gateway config
    agent/                   # per-node/sidecar config
  exporters/
    prometheus/
    loki/
    tempo/
    kafka/                   # future stream export
  instrumentation/
    web/                     # frontend OTel setup
    edge/                    # edge fn OTel setup
    worker/                  # future K8s worker OTel
  health/
    checks/                  # health check definitions
    probes/                  # blackbox scripts
  incident/
    runbooks/                # per-alert runbooks (linked from rules)
    postmortem-template.md
    tooling/                 # incident bot config
  config/
    environments/            # per-env overrides
    tenants/                 # per-tenant view/isolation
  rules/
    slo/                     # SLO definitions as code
    burn/                    # multi-window burn-rate rules (generated)
  retention/
    policies.yaml            # source for retention_policies table
  tests/
    alert-tests/             # promtool test files
    dashboard-tests/         # dashboard-linter, panel snapshot
    chaos/                   # observability chaos scenarios
  documentation/
    adr/                     # observability ADRs
    onboarding/              # instrumentation guide
  shared/
    labels/                  # allowlist of label keys
    scrubbers/               # PII redaction rules
    schemas/                 # log/event JSON schemas
```

Every subfolder has an owner in CODEOWNERS. Alert rules and SLOs require SRE + service-owner approval to merge.

---

## 13. Validation Rules

- **Metrics**: naming `<domain>_<subsystem>_<name>_<unit>`; unit suffixes mandatory (`_seconds`, `_bytes`, `_total`).
- **Logs**: validated against `shared/schemas/log-v1.json` at collector ingress; nonconforming logs dropped and counted.
- **Traces**: spans require `service.name`, `service.version`, `deploy_id`; missing -> drop + count.
- **Alert rules**: `promtool test rules` in CI + must include runbook + owner + severity.
- **Dashboards**: linted via `dashboard-linter`; must include panel titles, units, and description.
- **Health checks**: target must resolve; interval >= 30s.
- **Collectors**: config validated with `otelcol validate` in CI.
- **Retention policies**: hot < warm < cold; hot >= 7d for metrics/logs, 3d for traces.

---

## 14. Security

- **RBAC**: `obs.read`, `obs.write`, `obs.admin` permissions via `has_permission`. Enforced in API + Grafana (OAuth-mapped).
- **Telemetry access**: tenant-scoped views; enterprise tenants can query only their labels.
- **Sensitive log masking**: collector processors scrub before storage; source-side scrubbers as second line.
- **Encryption**: TLS 1.3 in flight; AES-256 at rest for all backends; managed KMS today.
- **Audit logging**: every config change and every alert acknowledgement writes to `audit_logs`.
- **Multi-tenant isolation**: Loki + Tempo tenant per environment + label-based row-level isolation for customer-scoped signals.
- **Secure collectors**: mTLS between collectors and gateways; OIDC for push endpoints from browsers.
- **OWASP**: standard controls (input validation on PromQL/LogQL proxies to block SSRF; timeouts; query cost limits).

---

## 15. Performance

- **Sampling**: 100% errors + 100% slow (> SLO threshold) + 10% baseline; tail-based at gateway.
- **Aggregation**: recording rules precompute expensive queries (per-service RED, SLO burn).
- **Compression**: Snappy for Prom remote-write, gzip for Loki/Tempo push.
- **Storage optimization**: Prom TSDB with Mimir/Thanos block storage; Loki chunks; Tempo blocks on object storage.
- **Query optimization**: query cost limiter in Grafana; heavy queries redirected to recording rules.
- **Caching**: Grafana query cache + panel cache; Cloudflare in front of read-only public endpoints (`/status`).
- **Indexing**: minimize Loki indexed labels (< 10 per stream).
- **Distributed processing**: horizontally scaled collectors + Prom/Loki/Tempo components; sharding by tenant + service.

Targets: PromQL p95 < 1s, LogQL p95 < 2s (24h window), Tempo trace lookup < 500ms.

---

## 16. Incident Management

- **Detection**: alerts -> Incident controller opens `incidents` row within 15s.
- **Creation**: unique `key` (INC-YYYYMMDD-####), initial severity from firing alert.
- **Escalation**: PagerDuty routes; auto-escalate at 15/30 min.
- **Assignment**: commander assigned on ack; scribe designated for P1.
- **Status tracking**: state machine `open -> ack -> mitigated -> resolved -> postmortem`.
- **Resolution**: requires linked mitigation action + validation query.
- **Postmortem**: template enforced; due 5 business days after resolution; action items tracked to closure.
- **Knowledge base**: each postmortem indexed and searchable; runbooks updated as part of the postmortem action items.

---

## 17. Event-Driven Operations

CloudEvents on the internal bus (module `00bg` handles delivery to external channels).

| Event | Producer | Consumers |
|---|---|---|
| `obs.metric.collected` | Collector | (internal only; metrics for meta-monitoring) |
| `obs.alert.triggered` | Alert engine | Incident controller, notifications, audit |
| `obs.alert.resolved` | Alert engine | Incident controller, notifications |
| `obs.incident.created` | Incident controller | Notifications, status page, comms channel bootstrap |
| `obs.incident.updated` | Incident controller | Notifications, audit |
| `obs.healthcheck.failed` | Prober | Alert engine, potential auto-rollback |
| `obs.trace.completed` | Tracing pipeline | Analytics for latency histograms |
| `obs.log.ingested` | Loki | Meta-monitoring only |
| `obs.slo.violated` | SLO evaluator | Notifications, release-freeze controller |
| `obs.recovery.detected` | Recovery evaluator | Notifications, incident controller |

Consumers subscribe by event type + label selector; no producer knows its consumers.

---

## 18. Testing Strategy

- **Monitoring tests**: unit tests for scrubbers, schemas; `otelcol validate` for collector configs.
- **Alert tests**: `promtool test rules` fixture per alert; end-to-end fires-when-expected suite in staging.
- **Tracing tests**: contract tests confirming trace context propagation across service boundaries.
- **Perf tests**: k6 hitting query APIs at target QPS; regression budgets in CI.
- **Load tests**: synthetic telemetry at 2x prod volume against staging pipeline.
- **Chaos**: drop collector, kill a Prom replica, poison a stream; assert alerts fire and no data lost.
- **Security tests**: fuzz PromQL/LogQL proxies; verify tenant isolation.
- **Regression**: dashboard snapshot tests, alert rule diff review.

---

## 19. Scalability

- **Billions of metrics/day**: shard Prom by service; use Mimir/Thanos for multi-tenant + long-term.
- **Petabytes of logs**: Loki with object storage backend + BoltDB shipper; per-tenant limits.
- **Millions of traces/day**: Tempo with object storage + tail-based sampling to keep hot store small.
- **Enterprise customers**: dedicated Loki/Tempo tenants for top tier; QoS via per-tenant rate limits.
- **Global regions**: regional collectors -> regional backends -> global federation for cross-region views.
- **Horizontal scaling**: every component is stateless-ish or shard-friendly; state lives in object storage.
- **Distributed collectors**: agent (per-node/sidecar) -> gateway (regional) -> backend. Backpressure handled at gateway.
- **Multi-cluster**: K8s Prom Operator per cluster + central federation.

---

## 20. Common Anti-Patterns

| Anti-pattern | Why it hurts | Avoidance |
|---|---|---|
| Monitor everything | Cardinality explosion, cost | Registry + budget + review |
| Monitor too little | Blind spots, missed SLOs | Golden template per service |
| No correlation | Slow RCA | Trace ID everywhere + exemplars |
| Weak alert rules | False alarms | SLO burn-rate, tested |
| Alert fatigue | Ignored alerts | Severity discipline, deduplication, ownership |
| Ignore SLOs | No error budget, no priorities | SLO-driven release governance |
| No tracing | Distributed RCA impossible | OTel from day one |
| Poor log structure | Unusable at scale | JSON only, schema-validated |

---

## 21. Enterprise Best Practices

- **Observability**: three signals + traces as first-class; user journey observability, not just service metrics.
- **SRE**: SLOs published to customers where contractual; error budgets govern release velocity.
- **Distributed systems**: assume failure, instrument recovery paths, alert on symptoms not causes.
- **Alert engineering**: every alert has an owner, severity, runbook, and acceptance criteria for resolution.
- **Performance**: query budgets enforced; dashboards owned by the team using them.
- **Security**: telemetry is data - protect it; audit all admin access.
- **Scalability**: cost per signal tracked; downsampling + tiered retention.
- **Op excellence**: game days quarterly test the observability stack itself.
- **DevSecOps**: security signals (auth failure, WAF blocks, admin actions) share the same pipeline.

---

## 22. Implementation Roadmap

**Phase 1 - Foundation (Weeks 1-3)**
Objectives: structured logs, `error_reports` piped centrally, basic health checks.
Deliverables: JSON logger enforced, `/healthz` + `/readyz` everywhere, uptime probes.
Priority: P0. Complexity: S.
Validation: 100% services emit structured logs; probes green for 7d.

**Phase 2 - Metrics & Prometheus (Weeks 4-6)**
Objectives: Prometheus + Grafana operational; golden dashboard template.
Deliverables: exporters, recording rules, per-service dashboards from template.
Priority: P0. Complexity: M.
Validation: RED metrics visible for every tier-1 service.

**Phase 3 - Tracing (Weeks 7-10)**
Objectives: OTel end-to-end; Tempo online; trace-log correlation.
Deliverables: OTel SDK in web + edge; collector gateway; Grafana Explore integration.
Priority: P1. Complexity: M.
Validation: 90% of requests carry propagated `trace_id`; jump from metric exemplar to trace works.

**Phase 4 - SLOs & Burn-rate Alerts (Weeks 11-13)**
Objectives: SLO catalog, multi-window burn-rate alerts, error budget dashboards.
Deliverables: `slos` table + evaluator; alerts routed via Alertmanager.
Priority: P0. Complexity: M.
Validation: induced regression trips fast-burn alert within 5 min.

**Phase 5 - Incident Platform (Weeks 14-17)**
Objectives: incident lifecycle in-app; comms channel bootstrap; postmortem workflow.
Deliverables: incidents API + admin UI, PagerDuty integration, template.
Priority: P1. Complexity: M.
Validation: full incident from alert -> postmortem executed end-to-end.

**Phase 6 - Multi-tenant + Scale (Weeks 18-22)**
Objectives: enterprise tenant isolation; long-term storage; cost controls.
Deliverables: Mimir/Thanos + Loki multi-tenant + Tempo scale-out; tenant quotas.
Priority: P1. Complexity: L.
Validation: 10x current signal volume sustained.

**Phase 7 - AIOps + Autonomy (2028+)**
Objectives: anomaly detection, predictive alerts, autonomous incident triage.
Deliverables: ML anomaly detector, auto-triage bot, auto-remediation for defined runbooks.
Priority: P2. Complexity: XL.
Validation: 30% incidents auto-triaged; false-positive rate < 5%.

---

## 23. Future Readiness

- **AI-powered anomaly detection**: streaming ML on metric/log embeddings.
- **Predictive failure analysis**: proactive alerts before SLO impact.
- **Autonomous incident response**: bots run defined runbooks with human approval only where required.
- **Self-healing infra**: signal -> control loop (K8s Operators, custom controllers).
- **Business observability**: BI-grade metrics alongside SRE metrics with the same tooling.
- **Multi-cloud monitoring**: OTel portability, no vendor lock-in.
- **OpenTelemetry native**: full OTel semantic conventions; drop legacy exporters as OTel maturity permits.
- **Intelligent capacity planning**: forecast-driven scaling and procurement.
- **AIOps integration**: enrichment from ITSM + change management + security tooling.
- **Autonomous ops center**: humans manage policy and postmortems, machines run the console.
