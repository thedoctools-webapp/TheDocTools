# Enterprise Monitoring Platform + Security Center

Two control planes built on the existing backend. A lot of the raw material already exists (error reports, SLO compute, web vitals, audit logs, SIEM push, DLQ, alert webhooks, health endpoints). The gap is that each lives on its own island: separate tables, separate admin screens, no shared service registry, no shared alert engine, no correlation, no posture scoring.

This plan builds the two missing centers and re-points the existing pieces at them. Nothing is simulated: every metric, log, and event comes from real traffic already flowing through the app.

## Scope boundaries

| Domain | Owner |
|---|---|
| Identity, login, MFA, sessions | existing Auth |
| Authorization decisions | existing authz engine |
| Operational health: logs, metrics, traces, uptime, cron, queues | Monitoring Platform (new) |
| Security intelligence: audit, threat detection, risk, incidents, posture, compliance | Security Center (new) |
| Perimeter traffic | edge/WAF layer, consumed as events |

Neither center owns business data. Both consume events from the existing outbox and event-tracking pipeline.

## Reality check on what we can and cannot run

Honest constraints, stated up front so the plan does not promise things that cannot exist here:

- There is no Kubernetes, Docker, Redis, or self-hosted Loki/Prometheus/Grafana in this stack. Those sections become **adapter-shaped**: a normalized ingest contract plus a pluggable source so an external collector can push into it. We do not fabricate cluster metrics.
- Continuous profiling and true tail sampling need a collector process. We ship the sampling policy model and head/error/latency sampling that the app can honor itself; tail sampling is documented as an external-collector concern.
- PagerDuty, Slack, Teams routing ship as real outbound channels through the existing webhook platform. Provider credentials are the user's to supply later.
- Compliance framework mappings ship as controls plus evidence links. No certification claims.

## Phase 1 | Monitoring core

**Data model** (small, metadata only, no raw telemetry in Postgres):
`mon_services` (service registry: name, tier, owner, environment, dependencies), `mon_service_health` (status, version, last ok/fail, consecutive failures), `mon_checks` (probe definitions), `mon_check_runs` (rolling window, auto-pruned), `mon_metric_rollups` (pre-aggregated RED/USE buckets per service per minute/hour), `mon_deployments`, `mon_cron_jobs` + `mon_cron_runs`, `mon_queues` + `mon_workers`, `mon_dependencies` (external provider health).

Raw logs, spans, and high-cardinality metrics stay out: they flow to the existing log drain and are queried by trace/request ID.

**Telemetry SDK** (`src/lib/monitoring/otel/`): structured log envelope with the full required field set (trace/span/correlation/request/deployment IDs, service, module, env, version), automatic redaction of secrets and PII, severity levels, and a metrics recorder that batches counters/histograms to a rollup endpoint. Trace and span propagation across the browser to edge-function boundary via `traceparent`.

**Ingest** (`monitoring-ingest` function): accepts batched logs, metric points, spans, and events. Validates with zod, redacts, dedupes, samples per the active policy, writes rollups, forwards raw signals to the drain.

## Phase 2 | Health, cron, queue, worker monitoring

- `monitoring-health` collector: probes DB, storage, search, auth, and each registered external provider; writes `mon_service_health`; computes healthy / degraded / unhealthy / unknown per service and per dependency.
- Public `/health`, `/health/live`, `/health/ready` responses that expose status only, never internals.
- Cron heartbeat contract: every scheduled function reports start and finish. Detector flags missed, delayed, duplicate, long-running, and failed runs against each job's schedule.
- Queue and worker observability derived from the real execution, workflow, webhook, and outbox queues: depth, waiting, active, failed, retries, dead-letter, stall detection, processing latency, throughput.

## Phase 3 | Alert engine and incidents

One engine, replacing the scattered per-feature alerting.

- `mon_alert_rules` (source, condition type: threshold / rate / percentage / duration / absence / anomaly, severity, window, cooldown), `mon_alerts` (fingerprint, dedupe key, group, state, ack, escalation step), `mon_maintenance_windows`, `mon_alert_routes`.
- Evaluator worker runs on cron against rollups, health, cron, queue, error, and dependency sources. Fingerprint + group + cooldown + maintenance suppression prevents alert storms.
- Routing by service, team, environment, severity, region through email, Slack, Teams, generic webhook, and PagerDuty-shaped payloads.
- Alert-to-incident promotion links the triggering alert, logs, traces, metrics window, recent deployments, and error groups onto the existing incident record, then drives assignment, mitigation, resolution, and postmortem.
- SLO/SLI: SLI definitions per service, target, rolling window, error budget and burn rate, budget-exhaustion alerts. Reuses and extends the existing SLO compute job.

## Phase 4 | Monitoring console

`/admin/monitoring` with tabs: Overview (service map with health and RED sparklines), Services, RED and USE dashboards, Latency percentiles (p50 to p99.9), Traces (search by trace or request ID with waterfall), Logs (full-text plus service, env, severity, time, trace correlation), Health, Cron, Queues and workers, Deployments (correlated with error and latency deltas), Dependencies, SLOs and error budgets, Alerts and rules, Cost observability (log, metric, trace, and retention volume with sampling and retention controls).

The existing AdminSre, AdminPerformance, AdminWebVitals, AdminErrorGroups, AdminErrorInspector, and AdminDlq screens become tabs or deep links here rather than parallel systems.

## Phase 5 | Security Center core

**Data model**: `sec_events` (normalized security event model: actor, org, source, IP, device, action, resource, severity, risk score, outcome, correlation and trace IDs, metadata), `sec_rules` (versioned, testable, enable/disable, tenant-aware), `sec_detections`, `sec_risk_scores` (score, level, reasons, evidence), `sec_incidents` + `sec_incident_actions` + `sec_incident_evidence`, `sec_alerts`, `sec_ip_rules` (allow, block, temporary, permanent, automated, with attribution and reversal), `sec_vulnerabilities`, `sec_config_baselines` + drift findings, `sec_posture_snapshots`.

Audit integrity: hash-chained append-only audit records with a verifier job, restricted modification, retention and archival, and an admin trail over the audit system itself. Existing `audit_logs` gets the chain and verification layered on rather than replaced.

**SIEM ingest**: one normalizer accepting events from auth, API gateway, edge functions, WAF, database, storage, AI platform, tool engine, billing, and monitoring. Existing `siem-push` and `siem-stream` become sources and sinks of this model.

## Phase 6 | Detection, correlation, risk, response

- Rule engine evaluating event, threshold, rate, correlation, behavioral, and anomaly rules.
- Correlation worker for multi-signal chains: repeated failed logins, then success, then new device, then API key creation, then large export produces one high-risk correlated event rather than five noisy ones.
- Explainable risk engine returning score, level, ranked reasons, and linked evidence. Never a bare number.
- Detections covering brute force, credential stuffing, account takeover, privilege escalation, unauthorized access, API and rate-limit abuse, bot activity, suspicious downloads and exports, malware, prompt and token abuse, and behavioral anomalies.
- Playbooks with policy-gated actions: revoke session, revoke API key, block IP, lock account, quarantine file, force MFA, step up auth. Every automated action records rule ID, reason, system actor, timestamp, result, related event, and audit record. Destructive actions are off until explicitly enabled per policy.

## Phase 7 | Security console, posture, compliance

`/admin/security` with: Dashboard (security score, active and critical threats, incidents, failed logins, suspicious sessions, MFA adoption, blocked IPs, WAF events, API abuse, vulnerabilities, compliance status), Audit log explorer with integrity verification, Threats and detections, Rules, Risk explorer, Incidents with timeline and evidence, Alerts, IP management, Sessions and devices, MFA policy, File security, AI security, Vulnerabilities, Configuration drift, Compliance controls and evidence, Reports.

Explainable posture score with per-factor contribution and a change log showing exactly why it moved. Compliance controls mapped to SOC 2, ISO 27001, GDPR, PCI DSS where applicable, and OWASP, each with owner, status, evidence links, risk, review date, and remediation. Scheduled daily, weekly, and monthly report generation.

## Phase 8 | Hardening, tests, docs

- Every new table: RLS with tenant isolation, explicit grants, admin or security-role gating, and sensitive-field filtering so payloads and secrets never reach unauthorized readers.
- Tests: unit tests for redaction, fingerprinting, sampling, SLO math, business-hours clocks, risk scoring, and hash-chain verification. Integration tests for ingest, health, cron detection, queue stall detection, alert dedupe and escalation, tenant isolation, audit tamper detection, IP blocking, and rate-limit abuse. Playwright coverage for both consoles. k6 load tests for ingest. Chaos scenarios: dependency down, queue flood, cron silence.
- Docs and ADRs: monitoring and security architecture, logging, metrics, tracing, alerting, SLO, health, cron and queue guides, threat model, SIEM, WAF, IP, MFA, audit, vulnerability, compliance and API security guides, incident-response and DR runbooks, plus production-readiness assessments for both platforms.

## Suggested order

Phases 1 to 4 first: monitoring is what makes the security work observable. Then 5 to 7, then 8 across both. Each phase ships working and typecheck-clean; I will report what is real versus adapter-shaped as we go.
