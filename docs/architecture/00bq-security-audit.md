# 00bq. Security Audit & Security Governance

Owner: Principal Security Architecture | CISO Office
Audience: Security Engineering, DevSecOps, Platform Engineering, Compliance, SRE
Horizon: 2026 → 2030
Stack of record (today): Lovable + Supabase (Postgres 15, GoTrue, PostgREST, Storage, Edge Functions) + Vercel + GitHub Actions
Stack of record (target): Docker, Kubernetes, Redis, Kafka, Cloudflare, OpenTelemetry, Terraform, multi-region

Companion modules: `02-rbac.md`, `11-audit.md`, `00bh-audit-logs.md`, `00at-file-security.md`, `00bm-monitoring-observability.md`, `00bn-backup-recovery.md`, `00bo-disaster-recovery.md`, `00bk-cicd.md`, `00bj-docker.md`, `00bl-production-deployment.md`, `00bp-performance-optimization.md`.

---

## 1. Security Audit Platform Overview

### 1.1 Purpose
Provide a single, always-on control plane that continuously assesses, validates, monitors, audits, reports, and improves the security posture of every layer of DocTools | frontend, backend, APIs, data, infrastructure, CI/CD, AI, integrations, and human operations | and produces defensible, auditor-grade evidence on demand.

### 1.2 Business Goals
- Enable enterprise sales by evidencing SOC 2 Type II, ISO 27001, GDPR, and (future) HIPAA/PCI DSS.
- Reduce breach blast radius (mean containment time < 60 min) and eliminate class-of-vulnerability recurrence.
- Turn compliance from an annual project into a continuous, automated, auditable stream.
- Protect brand, customer trust, and revenue: zero customer-visible data-integrity or confidentiality incidents.

### 1.3 Technical Goals
- Continuous, evidence-generating security verification of every artifact, environment, tenant, and identity.
- Policy-as-Code and Compliance-as-Code | every control is a testable, versioned assertion.
- Deterministic risk scoring, prioritization, and SLA-bound remediation.
- Event-driven detection and response, integrated with Monitoring, Audit Logs, Notifications, and CI/CD.
- Zero Trust everywhere: no implicit trust in network, identity, workload, or code.

### 1.4 Responsibilities
| Responsibility | Owner within platform |
|---|---|
| Policy authoring & lifecycle | Policy Service |
| Control catalog & mapping | Compliance Service |
| Scanning (SAST/DAST/SCA/IaC/secrets/container) | Scanner Orchestrator |
| Finding intake, dedupe, triage | Finding Service |
| Risk scoring & prioritization | Risk Engine |
| Evidence collection & attestation | Evidence Service |
| Remediation workflows & SLA | Remediation Service |
| Audit report generation | Reporting Service |
| Exception governance | Exception Service |
| Threat detection & IR handoff | Detection Service |

### 1.5 Module Boundaries (what it is NOT)
- Not the primary Audit Log store | consumes `audit_logs` (module 11), does not replace it.
- Not the runtime IDS/IPS | consumes Monitoring/OTel signals (module 00bm), does not operate the network dataplane.
- Not the ticket system | integrates with GitHub Issues / Jira, does not replace them.
- Not IAM | consumes `user_roles`, `has_permission` (module 02), does not mint identities.

### 1.6 Integration Strategy
Bus-first, pull-second. The platform emits/consumes on Kafka topics (`security.*`), reads read-only from every domain schema through scoped service accounts, writes only to its own `security_*` schema plus notifications and remediation tasks. All actionable outputs (block build, page on-call, freeze deploy) flow through **explicit, audited effectors**, never side-channel writes.

---

## 2. Security Domain Model

```
SecurityBaseline ── defines ──▶ SecurityControl ──implements──▶ CompliancePolicy
                                    │                               │
                                    ▼                               ▼
SecurityPolicy ──asserted by──▶ SecurityAudit ──produces──▶ SecurityFinding
                                    │                               │
                                    ▼                               ▼
                              SecurityEvidence                RiskAssessment
                                                                    │
Vulnerability ◀── correlates ── ThreatEvent                         ▼
      │                              │                     RemediationPlan
      └──────────► SecurityIncident ◀┘                              │
                        │                                           ▼
                        ▼                                     SecurityReview
                   AuditTrail (immutable) ◀── every mutation ──────┘
                        ▲
             SecurityException (time-boxed, approved deviations)
                        │
                   AuditReport (point-in-time, signed)
```

### 2.1 Entity Responsibilities
- **SecurityAudit**: A scoped, timestamped execution of one or more controls against a target (repo, service, tenant, cluster). Immutable record of scope, tooling, versions, and outcome.
- **SecurityPolicy**: Human-authored intent expressed as machine-checkable rules (OPA/Rego, SQL predicates, config lint). Versioned, signed, reviewable.
- **SecurityControl**: Concrete technical or procedural safeguard (e.g., "RLS enabled on every `public` table"). Maps N:M to compliance framework requirements.
- **ComplianceFramework**: Named external standard (SOC 2 CC6.1, ISO A.8.24, OWASP ASVS 4.0 V2.1.1). Immutable catalog synced from source.
- **SecurityFinding**: A single, deduplicated observation from a scanner or reviewer. Lifecycle: `open → triaged → in_progress → resolved | risk_accepted | false_positive`.
- **RiskAssessment**: Structured evaluation (likelihood × impact × exposure × exploitability) producing a normalized 0-100 risk score and tier (Critical/High/Medium/Low/Info).
- **Vulnerability**: Class-level flaw (CVE, CWE, misconfig ID). Findings reference vulnerabilities N:1.
- **ThreatEvent**: Runtime signal (failed auth burst, anomalous egress, WAF block, RLS bypass attempt).
- **SecurityIncident**: Confirmed adverse event requiring the IR runbook; groups findings, threats, and remediations.
- **RemediationPlan**: Owner, deadline (SLA-derived), steps, verification method, linked PR/ticket, closeout evidence.
- **SecurityEvidence**: Cryptographically hashed, timestamped artifact (log excerpt, config snapshot, screenshot, SBOM, attestation) supporting a control's operating effectiveness.
- **AuditReport**: Signed, point-in-time export (PDF/JSON/SARIF/OSCAL) for auditors, board, or customers.
- **SecurityBaseline**: The "golden" configuration for an asset class (Postgres, K8s, Node image). Deviations become findings.
- **SecurityException**: Formal, time-boxed, approved acceptance of a risk with compensating controls; auto-expires and re-opens the finding.
- **SecurityReview**: Human-in-the-loop gate (design review, threat model, pentest debrief) with structured outcome.
- **AuditTrail**: Append-only ledger of every mutation on any entity above. WORM, hash-chained.

---

## 3. Security Audit Scope

Every asset class has: a **baseline**, a **scanner set**, an **evidence contract**, and an **owner**.

| Layer | Baseline | Primary tooling (2026 → 2030) | Cadence |
|---|---|---|---|
| Frontend (React/TS) | OWASP ASVS L2, CSP strict, SRI, no `dangerouslySetInnerHTML` on user input | ESLint security plugin, Semgrep, Lighthouse security, CSP reporter | On PR + nightly |
| Backend services / Edge Functions | Secure-by-default handler, input validation (Zod), auth check, rate-limit | Semgrep, tsgo, custom AST rules, contract tests | On PR + nightly |
| REST APIs | OWASP API Top 10, schema-validated, authn/z on every route, quotas | Schemathesis / ZAP (DAST), replay diff, spec drift check | Nightly + pre-release |
| AuthN / AuthZ | Supabase Auth policy baseline: MFA available, HIBP, no anon writes, OAuth PKCE | Auth config linter, session policy tests | On config change + weekly |
| RBAC | `user_roles` only, SECURITY DEFINER `has_role`/`has_permission`, no role on `profiles` | pgTAP, RBAC drift job (`02-rbac §9`) | Nightly |
| Database (Postgres) | RLS enabled on every `public` table; GRANTs match policy; no `security invoker` bypasses | Supabase linter, custom SQL asserts, `pg_stat_statements` review | On migration + nightly |
| Supabase config | Auth providers allowlist, JWT rotation, storage policies, no permissive buckets | Config snapshot diff vs baseline | On change + daily |
| Infrastructure (future K8s) | CIS Kubernetes Benchmark, Pod Security Standards `restricted` | kube-bench, Kyverno, Trivy, Falco | Continuous |
| Containers | Distroless / minimal base, non-root, read-only FS, signed | Trivy, Grype, Cosign verify, SBOM (Syft) | On build + daily rescan |
| CI/CD | SLSA L3 target, signed provenance, least-privilege OIDC to cloud | GitHub Actions hardening, `actionlint`, StepSecurity, Sigstore | Per pipeline run |
| Secrets | Zero secrets in repo, KMS-backed, rotated, scoped | Gitleaks, TruffleHog, Supabase Secrets audit | On PR + hourly repo scan |
| Storage | Buckets private by default, signed URLs, retention policies | Bucket policy linter, object ACL audit | Daily |
| Billing | PCI-scope isolation, no PAN storage, webhook signature verification, idempotency | Stripe/Paddle webhook replay tests, PCI scoping audit | On change + monthly |
| AI Platform | Prompt-injection guards, PII redaction, model allowlist, rate + spend caps | Prompt-injection red-team suite, output classifier, token audit | Continuous |
| Third-party integrations | Vendor risk tier, scoped tokens, egress allowlist | Vendor register + scope diff, egress log audit | On add + quarterly |
| Developer Platform (SDK, playground, API keys) | Per-key scope, quotas, TLS-only, key rotation | Key usage audit, scope drift, honey-key detection | Continuous |

---

## 4. Security Audit Lifecycle

```
Baseline → Discover → Assess → Score → Comply → Remediate → Verify → Report → Monitor
    ▲                                                                            │
    └────────────────────────── continuous feedback ─────────────────────────────┘
```

1. **Security Baseline** | Codified golden state per asset class (Rego/SQL/YAML), signed and versioned.
2. **Asset Discovery** | Continuous inventory from Supabase catalog, Vercel/Vercel API, GitHub, K8s API, Cloudflare, Stripe. No asset = no coverage = automatic Critical finding.
3. **Policy Validation** | Each asset evaluated against every applicable policy; results normalized to findings.
4. **Vulnerability Assessment** | SAST, DAST, SCA, container, IaC, secrets, misconfig scanners (§5) run on schedule/event.
5. **Configuration Review** | Drift detection vs baseline (Supabase config, K8s manifests, GitHub repo settings, Cloudflare rules).
6. **Risk Scoring** | Deterministic formula: `risk = f(CVSS_or_severity, exploitability, exposure, blast_radius, data_class, compensating_controls)` → 0-100 → tier.
7. **Compliance Validation** | Findings and evidence mapped to control set; per-framework posture computed.
8. **Remediation Planning** | Auto-assign owner (CODEOWNERS + asset tag), SLA (Critical 24h, High 7d, Medium 30d, Low 90d), suggested fix (rule pack).
9. **Verification** | Fix re-runs the exact scanner that produced the finding; only a passing re-scan closes it. Manual close requires reviewer + reason.
10. **Reporting** | Executive dashboard, per-framework posture, per-team scorecard, customer trust page feed, auditor exports (OSCAL/SARIF/PDF).
11. **Continuous Monitoring** | Runtime detections (Falco, WAF, RLS violation counters, auth anomalies) reopen or create findings automatically.

---

## 5. Vulnerability Management

| Class | Tools (today → 2030) | Trigger | SLA source |
|---|---|---|---|
| SAST | Semgrep, CodeQL, custom AST | PR + nightly | Severity → tier |
| DAST | ZAP baseline, Schemathesis, custom auth-aware crawler | Nightly staging, weekly prod-shadow | Exposure-weighted |
| SCA | `bun audit`, OSV-Scanner, GitHub Dependabot, Snyk (optional) | On lockfile change + daily | CVSS + reachability |
| Container | Trivy, Grype, Docker Scout | On image build + daily rescan of running digests | CVSS + runtime exposure |
| Infrastructure (IaC) | Checkov, tfsec, Kyverno policies | On Terraform/K8s manifest PR | CIS mapping |
| Dependency (transitive) | OSV + SBOM (CycloneDX) diff | Nightly SBOM regen | Reachability analysis |
| Secrets | Gitleaks, TruffleHog, GitHub push protection | Pre-commit + push + hourly historic scan | Always Critical |
| Misconfiguration | Supabase linter, custom SQL asserts, K8s Polaris | On change + nightly | Blast-radius weighted |
| Threat intel | CISA KEV, GitHub Advisory, EPSS, vendor feeds | Every 15 min ingestion | KEV → Critical override |

Rules:
- Every finding carries scanner id, rule id, scanner version, target hash, evidence blob hash → reproducible.
- Deduplication key: `(rule_id, target_fingerprint, code_location_hash)`.
- Suppression only via `SecurityException` entity, never via inline comments in code.

---

## 6. Compliance Management

Approach: **one control catalog, many framework crosswalks**. Never duplicate controls per framework.

| Framework | Scope | How it's evidenced |
|---|---|---|
| SOC 2 Type II (CC-series) | Security, Availability, Confidentiality | Continuous control tests + evidence bundles auto-collected per period |
| ISO 27001:2022 (Annex A) | ISMS | Control mapping + management review records + risk register export |
| GDPR | EU personal data | DPIA templates, ROPA export, DSAR workflow logs, subprocessor register |
| CCPA / CPRA | CA personal data | Consumer request logs, do-not-sell flag, retention proofs |
| OWASP ASVS 4.0 (L2 target, L3 for auth/crypto) | AppSec | SAST/DAST rule coverage per requirement |
| OWASP Top 10 (2021 → future revs) | AppSec | Rule pack + regression tests per category |
| NIST CSF 2.0 | Governance overlay | Function/Category mapping report |
| CIS Benchmarks | K8s, Postgres, Docker, Linux | kube-bench, Docker Bench, Postgres CIS scripts |
| PCI DSS 4.0 (future) | If cardholder data ever in-scope | SAQ-A today (Stripe hosted), full scoping doc maintained |
| HIPAA (future) | If PHI added | BAA-gated tenants, encryption + access review evidence |

Design rule: adding a new framework must not touch controls | only add a mapping row.

---

## 7. Relationships

| Peer module | Interface | Direction |
|---|---|---|
| Monitoring (00bm) | OTel metrics/logs, alert webhooks | consume + emit `security.threat.*` |
| Audit Logs (11, 00bh) | `audit_logs` read-only view | consume |
| Notifications (08) | `security.*` → routed alerts | emit |
| CI/CD (00bk) | Required checks: SAST/SCA/secrets/IaC | emit gates |
| Docker (00bj) | Image signing verification, SBOM ingestion | consume attestations |
| API Platform (09) | Per-key scopes, quotas, anomaly signal | consume + emit |
| Administration (10) | Admin UI for findings, exceptions, reports | serve |
| Users / Roles / Permissions (02, 00ae, 00af, 00ag) | `has_permission('security.*')` | consume |
| Analytics (06) | Aggregated posture KPIs, not raw findings | emit |
| Future AI Security | Model inference over anonymized findings | future consumer |

---

## 8. REST API Architecture

Base path: `/api/v1/security`. All endpoints require authentication, RBAC-gated, and rate-limited (`api_request_logs`). Writes require `Idempotency-Key`.

| Resource | Endpoints | Permission slug |
|---|---|---|
| Audits | `GET /audits`, `POST /audits`, `GET /audits/:id`, `POST /audits/:id/cancel` | `security.audits.read` / `.run` |
| Reports | `GET /reports`, `POST /reports` (generate), `GET /reports/:id/download` | `security.reports.read` / `.generate` |
| Findings | `GET /findings`, `GET /findings/:id`, `PATCH /findings/:id` (triage), `POST /findings/:id/comments` | `security.findings.read` / `.triage` |
| Vulnerabilities | `GET /vulnerabilities`, `GET /vulnerabilities/:id` | `security.vulns.read` |
| Compliance | `GET /compliance/frameworks`, `GET /compliance/frameworks/:id/posture`, `POST /compliance/evidence` | `security.compliance.read` / `.evidence.write` |
| Risk | `GET /risk/assessments`, `POST /risk/assessments`, `GET /risk/register` | `security.risk.read` / `.write` |
| Remediation | `GET /remediations`, `POST /remediations`, `PATCH /remediations/:id`, `POST /remediations/:id/verify` | `security.remediation.*` |
| Policies | `GET /policies`, `POST /policies`, `PATCH /policies/:id`, `POST /policies/:id/publish` | `security.policies.*` |
| Evidence | `POST /evidence`, `GET /evidence/:id` (signed URL) | `security.evidence.*` |
| Exceptions | `GET /exceptions`, `POST /exceptions`, `POST /exceptions/:id/approve`, `POST /exceptions/:id/revoke` | `security.exceptions.*` |

Conventions: cursor pagination, ETag on singletons, SARIF/OSCAL export on reports, all list endpoints filterable by `severity, status, framework, owner, since, tenant_id`.

---

## 9. Database Design

Dedicated schema `security` (separate GRANTs, RLS on every table; only `service_role` and `security.*` service accounts read raw data; admins read via SECURITY DEFINER views).

Core tables (columns illustrative, not exhaustive):

- `security.audits(id, scope_type, scope_ref, started_at, finished_at, status, initiator_id, tool, tool_version, config_hash, summary jsonb)`
- `security.findings(id, audit_id, rule_id, scanner, severity, tier, target_type, target_ref, code_location, dedupe_key UNIQUE, status, first_seen_at, last_seen_at, closed_at, closed_reason, evidence_id, cvss numeric, epss numeric, kev boolean, risk_score int)`
- `security.vulnerabilities(id, source, external_id UNIQUE, cve, cwe, cvss, epss, kev, published_at, summary)`
- `security.finding_vulnerability(finding_id, vulnerability_id, PK)`
- `security.risk_assessments(id, finding_id NULL, asset_type, asset_ref, likelihood, impact, exposure, blast_radius, data_class, score int, tier, rationale, assessed_by, assessed_at)`
- `security.policies(id, slug UNIQUE, version, body_rego text, body_meta jsonb, status, published_at, published_by)`
- `security.controls(id, slug UNIQUE, title, description, owner_team, automated boolean, test_ref)`
- `security.compliance_frameworks(id, slug UNIQUE, version, source_url)`
- `security.framework_control_map(framework_id, control_id, requirement_ref, PK(framework_id, control_id, requirement_ref))`
- `security.evidence(id, control_id, collected_at, collector, hash_sha256, storage_ref, retention_until, metadata jsonb)`
- `security.reports(id, kind, period_start, period_end, framework_id NULL, status, generated_by, storage_ref, signature)`
- `security.exceptions(id, finding_id, reason, compensating_controls, requested_by, approved_by, approved_at, expires_at, status)`
- `security.reviews(id, kind, subject_type, subject_ref, outcome, reviewer_id, notes, occurred_at)`
- `security.audit_trail(id, actor_id, entity_type, entity_id, action, diff jsonb, prev_hash, row_hash, created_at)` | append-only, hash-chained, no UPDATE/DELETE grants.

Indexes: `(status, tier, last_seen_at desc)` on findings; `(framework_id, control_id)` on mapping; `(dedupe_key)` unique on findings; partitioning on `audit_trail` monthly.

Every table follows the platform rule: `CREATE TABLE` → `GRANT` → `ENABLE RLS` → `CREATE POLICY` in the same migration. Only `security.reports` and derived posture views are exposed (read) to `authenticated` with `has_permission('security.reports.read')`; all raw finding tables are `service_role` + SECURITY DEFINER view access.

---

## 10. Folder Structure

```
security/
├── audit/               # Audit orchestration configs, run manifests, schedules
├── policies/            # Policy-as-Code (Rego, SQL asserts, YAML rules), signed, versioned
├── controls/            # Control catalog (one file per control, machine-readable)
├── vulnerabilities/     # Rule packs, custom Semgrep/CodeQL queries, suppression rationale
├── compliance/          # Framework crosswalks (SOC2, ISO, GDPR, OWASP, NIST, CIS)
│   ├── soc2/
│   ├── iso27001/
│   ├── gdpr/
│   ├── owasp-asvs/
│   └── cis/
├── risk/                # Risk model config, scoring weights, data-class registry
├── reports/             # Report templates (OSCAL, SARIF, PDF), export renderers
├── evidence/            # Evidence collectors (scripts, edge functions), retention configs
├── remediation/         # Playbooks per rule id, auto-fix codemods, PR templates
├── automation/          # Scanner orchestrator, schedulers, event handlers
├── integrations/        # Adapters: GitHub, Vercel, Supabase, K8s, Cloudflare, Stripe
├── monitoring/          # OTel dashboards, alert rules for security signals
├── documentation/       # Threat models, DPIAs, ROPA, IR runbooks, exception log
├── tests/               # pgTAP, policy unit tests, red-team suites, regression
└── shared/              # Types, schemas, common risk fns, evidence hashing utils
```

Each directory owns a `README.md` describing scope, `OWNERS`, and CI required-checks it feeds.

---

## 11. Validation Rules

- **Policies** | Must parse (Rego compile), must have `slug`, `version`, at least one framework mapping, at least one test in `tests/`, signed by CODEOWNERS.
- **Controls** | Must map to ≥1 framework requirement; must declare automated vs manual; automated controls must reference a test that runs in CI.
- **Audit reports** | Immutable after `status='published'`; must carry framework version, control set hash, evidence bundle hash, generator signature.
- **Evidence** | SHA-256 hashed, timestamped, storage-referenced, retention date computed from framework rule; missing hash → reject.
- **Risk scores** | Deterministic function; inputs and weights version-pinned in `risk/model.yaml`; changes require security review + backfill note.
- **Exceptions** | Require: business justification, compensating controls, approver with `security.exceptions.approve` permission, `expires_at ≤ 90 days` (Critical: 30). Auto-revoke on expiry.
- **Remediation plans** | Owner, SLA-derived deadline, verification method (`rescan | test | manual`), linked change (PR/ticket) required before `in_progress`.
- **Security reviews** | Structured outcome enum, artifacts attached, follow-up findings created for any "must-fix".

---

## 12. Security Architecture (of the security platform itself)

- **Zero Trust** | Every service authenticates with short-lived, workload-bound identities (OIDC/SPIFFE); no shared secrets; network policies default-deny.
- **RBAC** | `security.*` permission slugs, layered on module 02. Sensitive actions (approve exception, publish policy, generate customer report) require step-up MFA.
- **MFA** | Enforced for all `security.*` privileged roles; WebAuthn preferred; SSO via SAML with SCIM deprovisioning.
- **Encryption** | TLS 1.3 in transit; AES-256 at rest; per-tenant envelope encryption for evidence in enterprise tier; KMS-managed keys with annual rotation.
- **Secrets management** | Supabase Secrets today; move to external KMS + short-lived tokens (workload identity) for future K8s.
- **Secure APIs** | Zod-validated inputs, output schema pinning, per-key quotas, anomaly detection on the API gateway, all mutations audited.
- **Infrastructure security** | Pod Security `restricted`, network policies, admission controllers (Kyverno), signed images (Cosign), attested provenance (SLSA L3 target).
- **Identity protection** | HIBP enabled, brute-force lockout, session anomaly (impossible travel, new device), forced logout on privilege change.
- **Security logging** | Every read of finding/evidence is logged (who, when, filter, result count); admin actions double-logged in `audit_logs` and `security.audit_trail`.
- **Tamper protection** | `security.audit_trail` is append-only, hash-chained (`row_hash = sha256(prev_hash || row_json)`), exported daily with a signed manifest to WORM storage; `UPDATE`/`DELETE` grants revoked.

---

## 13. Performance

- **Continuous scanning** with **incremental audits**: only changed files, changed images, changed manifests re-scanned; full sweeps nightly.
- **Parallel validation**: scanner orchestrator shards by target; K8s-based workers autoscale on queue depth (Kafka `security.scan.request`).
- **Risk prioritization**: worker pool processes Critical/KEV first; SLA clocks tick immediately on detection.
- **Distributed analysis**: SBOM + finding correlation runs in Redis-backed workers; heavy compliance rollups precomputed nightly.
- **Caching**: rule-pack compilation cached by hash; scanner base images pre-warmed; framework mappings materialized.
- **Resource optimization**: bin-pack scanners by CPU profile; DAST scoped to changed routes on PR, full surface nightly.
- **Audit scheduling**: cron matrix by asset criticality (T0 hourly, T1 daily, T2 weekly, T3 monthly), skewed to avoid stampedes.

Targets: PR security gate p95 < 5 min; nightly full sweep < 90 min; finding intake → dedupe < 2 s; posture dashboard TTFB < 500 ms.

---

## 14. Monitoring

Dashboards + alerts (OTel → Prometheus/Grafana → Alertmanager → PagerDuty/Notifications):

- **Security events**: authn failure rate, MFA challenge rate, RLS denial rate, WAF blocks.
- **Threat detection**: anomalous API key usage, egress to non-allowlisted domains, container escape indicators (Falco).
- **Compliance status**: per-framework % controls passing, drift count, evidence freshness.
- **Risk trends**: open findings by tier, mean age, SLA breach rate, exception backlog.
- **Authentication events**: impossible travel, new-country logins, admin escalations.
- **API abuse**: 4xx/5xx by key, rate-limit hits, scope misuse.
- **Infrastructure security**: image drift (running vs signed), Kyverno denials, node CIS score.
- **Policy violations**: OPA deny rate per policy, top offenders.

Alert taxonomy: `SEV1` (active exploit / data at risk), `SEV2` (Critical finding on prod), `SEV3` (SLA breach), `SEV4` (posture regression). Every alert links to runbook, dashboard, and query.

---

## 15. Logging

All logs structured JSON, OTel semantic conventions, PII redacted at source, shipped to central log store (Loki today, tiered to object storage after 30 days), retained per data-class matrix.

| Log stream | Contents | Retention | Access |
|---|---|---|---|
| Security logs | Scanner runs, policy evals, finding lifecycle | 2 years hot, 7 years cold | `security.logs.read` |
| Audit logs | Every entity mutation (see module 11) | 90d hot / 2y warm / 7y cold | `audit.read` |
| Compliance logs | Evidence collection, report generation, attestations | Per framework (min 7y for SOC 2 evidence) | `security.compliance.read` |
| Authentication logs | Login, MFA, session lifecycle, admin escalations | 1 year | `security.authn.read` |
| Infrastructure logs | K8s API audit, admission decisions, network policy denies | 1 year | Platform + Security |
| Policy logs | OPA decisions with input hash + rule id | 1 year | Security |
| Threat logs | Detections, IoCs, WAF, egress anomalies | 2 years | Security |
| Incident logs | Timeline, actions, communications, postmortem | 7 years | Security + Legal |

Log integrity: each stream hashed and anchored daily; export bundles signed.

---

## 16. Event-Driven Operations

Bus: Kafka (future) / Postgres LISTEN-NOTIFY + edge functions (today). Topic namespace: `security.*`. Every event carries `id, occurred_at, actor, subject, tenant_id, trace_id, schema_version`.

| Event | Producer | Primary consumers |
|---|---|---|
| `security.audit.started` | Scanner orchestrator | Monitoring, Reporting |
| `security.audit.completed` | Scanner orchestrator | Finding service, Compliance, Reporting |
| `security.finding.detected` | Finding service | Risk engine, Remediation, Notifications |
| `security.finding.dedup_merged` | Finding service | Analytics |
| `security.vulnerability.detected` | SCA / KEV feed | Finding service, Remediation |
| `security.risk.increased` | Risk engine | Notifications, Executive dashboard |
| `security.compliance.violation` | Compliance service | Notifications, Reporting, Admin UI |
| `security.threat.detected` | Detection service | IR runbook, Notifications, Monitoring |
| `security.remediation.completed` | Remediation service | Finding service (verify), Reporting |
| `security.policy.updated` | Policy service | Scanner orchestrator (recompile), Audit trail |
| `security.exception.approved` / `.expired` | Exception service | Finding service (suppress/reopen), Notifications |
| `security.incident.created` / `.updated` / `.resolved` | Incident service | IR channel, Comms, Postmortem |

Consumers are idempotent (event id dedupe), retried with exponential backoff, DLQ after N failures with alert.

---

## 17. Testing Strategy

- **Security unit tests**: every policy has positive + negative fixtures; every scanner rule has a passing and failing example.
- **Penetration tests**: annual external, quarterly internal, scope covers auth, tenancy isolation, API abuse, AI prompt injection, billing tamper.
- **Red team exercises**: semi-annual, objective-based (data exfil, privilege escalation, tenant hop); results fed as findings.
- **Compliance validation**: nightly control test suite; failing tests block the compliance dashboard's green state and create findings.
- **Infrastructure security tests**: kube-bench, Docker Bench, Trivy on every image, Kyverno tests on every policy PR.
- **API security tests**: Schemathesis fuzzing, auth-matrix tests (each role × each endpoint), IDOR probes on tenant-scoped resources.
- **Chaos security tests**: revoke a KMS key in staging, kill a scanner, inject a bad policy | verify detection, alerting, and recovery.
- **Regression tests**: every closed finding gets a regression test in `tests/`; CI fails if reintroduced.

---

## 18. Scalability

- **Millions of users**: authn/z checks are indexed and STABLE (module 02); anomaly detection sampled + aggregated, not per-request synchronous.
- **Enterprise customers**: per-tenant evidence bundles, per-tenant risk views, isolated report signing keys.
- **Global regions**: scanners run per-region against regional replicas; findings replicated to primary security store; reports assembled globally.
- **Multi-tenant SaaS**: all `security.*` tables tenant-scoped where applicable; cross-tenant queries only via admin SECURITY DEFINER functions with audit.
- **Distributed infrastructure**: workers on K8s HPA scale with `security.scan.request` lag; regional Redis for dedupe caches.
- **Hybrid / multi-cloud**: scanner adapters per cloud (AWS Config, GCP SCC, Azure Defender) publishing to the same finding schema.
- **AI services**: dedicated scanner class for prompts/outputs; token & spend caps enforced by the AI gateway, audited here.

---

## 19. Common Anti-Patterns

| Anti-pattern | Why it fails | Correct approach |
|---|---|---|
| Annual "point-in-time" audits only | Posture rots between audits; auditors reject | Continuous controls with dated evidence |
| Hardcoded secrets in repo or `.env` committed | Instant leak; irrecoverable | Supabase Secrets / KMS + push protection + hourly historic scans |
| Weak RBAC (role on `profiles`) | Privilege escalation trivial | Separate `user_roles` + SECURITY DEFINER (`02-rbac.md`) |
| Ignoring transitive dependency risk | Long-tail CVEs, supply-chain attacks | SBOM + OSV + reachability + KEV auto-escalation |
| Unstructured or optional logging | Cannot investigate, cannot prove control operation | Structured JSON, mandatory fields, retention matrix, tamper-evident |
| No compliance validation in CI | Drift ships to prod | Compliance-as-Code gates required on protected branches |
| Ad-hoc incident response | Slow, inconsistent, no evidence | Codified runbooks, IR ledger, mandatory postmortems |
| Delayed patch management | KEV exploited within days | SLA by tier, auto-PR bots, patch-week ritual |
| Suppressing findings via code comments | Invisible risk acceptance | `SecurityException` with approval + expiry |
| Trusting scanner output blindly | Alert fatigue, false confidence | Dedupe + risk score + human triage on new rule versions |

---

## 20. Enterprise Best Practices

- **Zero Trust**: verify explicitly, least privilege, assume breach | applied to users, workloads, and CI runners.
- **DevSecOps**: shift-left (PR gates) + shift-right (runtime detection); security owns tooling, product owns fixes.
- **AppSec**: threat model every new domain; ASVS L2 baseline; automated SAST/DAST/SCA; secure-by-default templates.
- **Cloud security**: CIS benchmarks, IaC scanning, drift detection, workload identity, private networking by default.
- **Compliance**: one control catalog, many crosswalks; evidence auto-collected; audits are exports, not events.
- **Threat management**: intel feeds (KEV, EPSS, vendor advisories), detections mapped to MITRE ATT&CK, purple-team validation.
- **Operational security**: change management with security review for high-risk changes; break-glass procedures logged and reviewed.
- **Governance**: security steering committee, quarterly risk review, board-level KPI (mean-time-to-remediate, SLA compliance, posture score).
- **Risk management**: register with owners, deadlines, compensating controls, revisit cadence tied to tier.

---

## 21. Implementation Roadmap

### Phase 0 | Foundations (Weeks 0-4)
- Objectives: catalog existing controls, create `security` schema, publish permission slugs, wire audit trail hash chain.
- Deliverables: control catalog v1, `security_*` tables with RLS+GRANTs, `has_permission` slugs shipped, Supabase linter in CI.
- Dependencies: RBAC (02), Audit Logs (11).
- Priority: Critical | Complexity: M.
- Validation: every `public` table has RLS; every `security.*` table has GRANTs; admin can view findings via SECURITY DEFINER view.

### Phase 1 | Shift-Left (Weeks 4-10)
- Objectives: PR-time security gates.
- Deliverables: Semgrep, `bun audit`/OSV, Gitleaks, actionlint, Checkov on IaC PRs; required checks on protected branches.
- Priority: Critical | Complexity: M.
- Validation: PRs blocked on Critical/High new findings; suppression only via exception entity.

### Phase 2 | Continuous Scanning & Findings (Weeks 8-16)
- Objectives: scanner orchestrator, finding intake, dedupe, risk scoring.
- Deliverables: nightly SAST/SCA/IaC/secret sweep, container rescan of running digests, findings dashboard, SLA clocks.
- Dependencies: Monitoring (00bm), Notifications (08).
- Priority: High | Complexity: L.
- Validation: reproducible finding from clean re-run; dedupe key stable across scanner versions.

### Phase 3 | Compliance-as-Code (Weeks 14-22)
- Objectives: SOC 2 + ISO + OWASP ASVS crosswalks; automated evidence collection; posture dashboard.
- Deliverables: framework mappings, evidence collectors, OSCAL export, customer trust page feed.
- Priority: High | Complexity: L.
- Validation: auditor dry-run produces complete evidence bundle for a chosen quarter.

### Phase 4 | Runtime Detection & IR (Weeks 20-30)
- Objectives: threat detection, incident lifecycle, IR runbooks.
- Deliverables: RLS violation counters, auth anomalies, WAF integration, incident entity + timeline, on-call rotation, postmortem template.
- Dependencies: Monitoring (00bm), DR (00bo).
- Priority: High | Complexity: L.
- Validation: tabletop exercise executes end-to-end with generated evidence and postmortem.

### Phase 5 | Governance & Exceptions (Weeks 26-32)
- Objectives: formal exception workflow, quarterly reviews, executive KPIs.
- Deliverables: exception service, approval UI, auto-expiry, KPI dashboards, board report generator.
- Priority: Medium | Complexity: M.
- Validation: 100% of open suppressions expressed as exceptions with expiry.

### Phase 6 | Cloud-Native Expansion (Weeks 30-44)
- Objectives: K8s + container maturity; SLSA L3.
- Deliverables: kube-bench, Kyverno, Falco, signed images (Cosign), attested builds, workload identity.
- Dependencies: Docker (00bj), CI/CD (00bk), Prod Deploy (00bl).
- Priority: Medium | Complexity: L.
- Validation: verify-only admission enforced; unsigned image rejected.

### Phase 7 | AI Security (Weeks 40-52)
- Objectives: AI-specific controls.
- Deliverables: prompt-injection guards, output classifier, PII redaction, model allowlist, token & spend caps auditable.
- Priority: Medium | Complexity: M.
- Validation: red-team suite passes; abuse alerts fire under load.

### Phase 8 | AI-Assisted SecOps (2027+)
- Objectives: assistive triage, anomaly explanation, autonomous low-risk remediation.
- Deliverables: LLM-backed triage assistant, auto-PR remediation for classed low-risk rules, predictive risk model.
- Priority: Strategic | Complexity: XL.
- Validation: human-approval-in-the-loop metrics; false-positive rate below threshold.

---

## 22. Future Readiness (through 2030)

- **AI-Powered Threat Detection**: LLM + graph analytics over identity, network, and API telemetry; MITRE ATT&CK mapping.
- **Autonomous Security Audits**: agents that plan, execute, and evidence control tests, subject to human approval gates.
- **Predictive Risk Analysis**: forecasts likely exploited CVEs (EPSS-informed) and hotspot code paths before exploitation.
- **Continuous Compliance Automation**: audit-ready every day; regulators consume a signed live feed, not annual PDFs.
- **Self-Healing Security Controls**: policy-driven auto-remediation (rotate leaked key, quarantine workload, revoke session) with reversible actions and full audit.
- **Multi-Cloud Security Governance**: cloud-agnostic control plane; per-cloud adapters normalize to one finding schema.
- **Runtime Threat Intelligence**: real-time IoC ingestion, egress inspection, anomaly baselines per tenant.
- **Autonomous Incident Response**: playbooks executed by agents (isolate, rotate, notify) with mandatory human sign-off on customer impact.
- **Security Digital Twin**: simulate attacks and control changes against a live model of production before applying.
- **AI-SOC**: 24/7 triage, correlation, and comms drafting assisted by AI; human analysts focus on decisions, not toil.

Design constraints kept throughout: everything is Policy-as-Code, everything is evidenced, every automated action is reversible and audited, and no automation bypasses the exception + review lifecycle.
