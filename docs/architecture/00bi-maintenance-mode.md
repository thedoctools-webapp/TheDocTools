# Maintenance Mode Platform Architecture

Status: Specification | Owner: SRE & Platform Engineering | Target: GA through 2030
Related: `10-admin.md`, `12-settings-flags.md`, `16-multitenant.md`, `17-observability.md`, `00bh-audit-logs.md`, `00bg-notification-system.md`

---

## 1. Maintenance Platform Overview

### 1.1 Purpose
The Maintenance Mode module is the **single control plane** for taking parts of the platform out of service safely: for planned upgrades, emergency mitigation, database work, and progressive deployments. It coordinates activation, user communication, health verification, and recovery so that every maintenance event is deliberate, observable, reversible, and auditable.

### 1.2 Business Goals
- Preserve customer trust by making maintenance predictable, well-communicated, and short.
- Meet enterprise uptime SLAs (99.9% baseline, 99.95% enterprise) with published maintenance windows.
- Reduce revenue loss during incidents through fast rollback and graceful degradation.
- Enable regulated customers (SOC 2, ISO 27001) to satisfy change-management controls.

### 1.3 Technical Goals
- **Instant, global activation** (< 5 s propagation via edge + Redis) with no cold cache path.
- **Fail-safe defaults**: on control-plane failure the app stays *available*, never accidentally in maintenance.
- **Scoped kill switches**: global, region, tenant, module, feature, and read-only variants.
- **Deterministic rollback** with pre-declared plans and one-click execution.
- **Full audit trail** integrated with the audit-logs and notifications modules.

### 1.4 Responsibilities
Owns: maintenance windows, schedules, activation flags, scoped bypass, maintenance UX, notifications hand-off, health verification hooks, rollback/recovery orchestration, post-mortem records.

Does **not** own: deployment pipelines (CI/CD), infrastructure IaC, incident management (paging), or feature-flag lifecycle beyond maintenance-scoped flags.

### 1.5 Module Boundaries
```
[Operators]      [Schedulers]      [CI/CD hooks]
      \              |               /
        [Maintenance Control API]
      /       |         |         \
[Edge Guard] [App Guard] [DB Guard] [Notifier]
      \       |         |         /
             [Observability + Audit]
```
Producers: operators, scheduled jobs, CI/CD, incident tools. Consumers: edge middleware, app router, DB guard, notification system, status page, SIEM.

### 1.6 Integration Strategy
Event-driven. Every state change emits a CloudEvent on `maintenance.*`. Enforcement is pull-based (readers cache state) plus push-based (edge subscribers invalidate cache on event). One HTTP contract for control, one event contract for enforcement.

---

## 2. Maintenance Domain Model

| Entity | Responsibility |
|---|---|
| **MaintenanceWindow** | The primary aggregate: a planned or emergency period with scope, timing, status, comms, and plans. |
| **MaintenanceSchedule** | Recurrence rules (RRULE), timezone, blackout awareness. |
| **MaintenanceType** | Enum: scheduled, emergency, rolling, blue-green, canary, feature, api, database, infrastructure, security, partial, full. |
| **MaintenancePolicy** | Reusable rules: required approvers, min notice, allowed windows, notification templates. |
| **MaintenanceStatus** | State machine: `draft → pending_approval → approved → scheduled → pre_check → active → verifying → completed | rolled_back | cancelled`. |
| **MaintenanceAnnouncement** | Content: title, body (localized), severity, affected scope, ETA. |
| **MaintenanceNotification** | Delivery record per channel/audience; owned by notification module, referenced here. |
| **AffectedService** | Logical service (`api`, `checkout`, `ai-run`) impacted. |
| **AffectedModule** | Product module impacted (billing, notifications, playground). |
| **MaintenanceRule** | Enforcement predicate: scope (global/region/tenant/module/feature), mode (down/read_only/degraded), audience. |
| **ExceptionRule** | Bypass entries: user ids, roles, IP CIDRs, API keys, health checks, admin routes. |
| **EmergencyMaintenance** | Subtype allowing reduced notice + post-hoc approval; requires incident id. |
| **RecoveryPlan** | Ordered, idempotent steps to restore service (cache warm, index rebuild, replay queues). |
| **RollbackPlan** | Ordered, idempotent steps to revert the change (migration down, deploy pin, DNS revert). |
| **MaintenanceApproval** | Signed approval records with approver id, role, comment, timestamp. |
| **MaintenanceAuditRecord** | Pointer into `audit_logs`; every state transition emits one. |
| **MaintenanceVersion** | Snapshotted, immutable version of the window (for post-review and rollback reproduction). |

Invariants:
- A window is immutable after `approved`; changes require a new version.
- `active` state requires at least one enforced `MaintenanceRule`.
- Every window has a `RollbackPlan` before it can be `approved` (except read-only mode).

---

## 3. Maintenance Types

| Type | Scope | Traffic Behavior | Typical Use |
|---|---|---|---|
| **Scheduled** | any | drain then block | version upgrades |
| **Emergency** | any | immediate block | active incident |
| **Rolling** | region-by-region | shift traffic away | node OS patch |
| **Blue-Green** | full stack | atomic switch | major release |
| **Canary** | % of tenants/users | monitor + expand | risky feature |
| **Feature** | one feature flag | 503 or fallback UI | AI provider outage |
| **API** | one API version | 503 + `Retry-After` | breaking API rev |
| **Database** | read-only or offline | R/O mode preferred | index rebuild |
| **Infrastructure** | region | reroute | cloud provider work |
| **Security** | any | often emergency | active exploit |
| **Partial** | subset of modules | rest stays up | payments freeze |
| **Full System** | everything | last resort | disaster |

Every type maps to one or more `MaintenanceRule` templates so operators pick a type and the platform generates the right rules.

---

## 4. Maintenance Lifecycle

1. **Planning** | operator drafts window: type, scope, timing, plans, comms.
2. **Approval** | policy engine determines required approvers; each signs; audited.
3. **Scheduling** | added to calendar; conflict + blackout + dependency checks run.
4. **Pre-Checks** | automated: backups verified, health green, no active incident, deploy pipeline idle.
5. **User Notification** | T-7d, T-24h, T-1h, T-5m emails/in-app/status page per policy.
6. **Activation** | rule set pushed to Redis + edge KV; edge guard begins enforcing.
7. **Health Verification** | synthetic probes + real-user metrics verify expected behavior (right users blocked, bypass working, no leaked errors).
8. **Monitoring** | live dashboard: enforcement rate, error rate, queue depth, DB health.
9. **Rollback** | if verification or SLO breaches, run `RollbackPlan`; state → `rolled_back`.
10. **Recovery** | run `RecoveryPlan` (cache warm, queue replay, index rebuild).
11. **Completion** | deactivate rules; run post-checks; notify users; publish RCA if applicable.
12. **Post-Maintenance Review** | metrics captured, incident post-mortem doc auto-drafted from timeline events.

Every transition is idempotent and re-entrant.

---

## 5. Maintenance Control Engine

Scopes, composable and precedence-ordered (specific wins over broad):

- **Global** | affects all tenants and regions.
- **Region** | one geographic region only.
- **Organization/Tenant** | single tenant or list; used for enterprise-scoped work.
- **Feature flag** | integrates with flags module; a maintenance-scoped flag override with TTL.
- **Read-Only mode** | writes blocked, reads pass; DB role swapped or app-level guard.
- **Grace period** | in-flight requests allowed to complete for N seconds before block.
- **Whitelisted users** | by user id or role; enforced by edge guard.
- **Administrative bypass** | `super_admin` and on-call role always bypass except `full_system` type.
- **Scheduled activation** | cron-like activation at `starts_at`; no manual step needed.
- **Automatic deactivation** | at `ends_at` OR when `RecoveryPlan` completes; whichever is later, capped at `max_duration`.

State store: Redis (primary) + Postgres (source of truth) + edge KV (mirror). Readers use edge KV with 5 s TTL; writers publish invalidation events on the bus.

Fail-safe: if control store is unreachable, edge guard defaults to **allow** unless local cache has a valid `active` rule.

---

## 6. Maintenance Scheduling

- **Recurring** | RFC 5545 RRULE (e.g. `FREQ=WEEKLY;BYDAY=SU;BYHOUR=3`).
- **One-time** | explicit `starts_at`, `ends_at` (UTC stored, TZ metadata retained).
- **Timezone awareness** | operator picks TZ; system stores UTC and displays in viewer's TZ.
- **Maintenance calendar** | unified view across modules, regions, tenants.
- **Conflict detection** | overlaps with other windows on same scope; deploy freezes; other tenant's business hours.
- **Dependency validation** | if `checkout` needs `payments`, checkout maintenance auto-includes payments as affected.
- **Blackout windows** | tenant-declared no-fly zones (e.g. Black Friday); scheduler refuses unless override with justification.
- **Approval workflow** | policy-driven: low-risk auto-approved; high-risk needs SRE + product; emergency needs post-hoc within 24h.

---

## 7. Maintenance Experience

- **Custom page** | server-rendered at edge; no JS bundle needed; < 20 KB.
- **Branded** | pulls tenant branding tokens (logo, colors) from Branding module.
- **Localized** | messages authored via Localization module (ICU MessageFormat).
- **Countdown timer** | client-side, driven by `ends_at`.
- **Estimated completion time** | live updated via signed short-poll endpoint (works even in R/O mode).
- **Progress updates** | operator posts updates; broadcast to open pages via SSE fallback to polling.
- **Status banner** | shown in-app when window is scheduled or degraded (not blocked); dismissable per session.
- **Status page** | public status page hydrated from maintenance events; per-region components.
- **Contact info** | support email, status page URL, incident id if emergency.

Accessibility: WCAG 2.2 AA, screen-reader announcements, no blocking modals for status banner.

---

## 8. Relationships

| Module | Relationship |
|---|---|
| Users | Bypass by user id/role; notifications targeted per user prefs. |
| Organizations | Tenant-scoped windows; blackout windows; enterprise SLAs. |
| Roles | `sre.oncall`, `maintenance.approver`, `maintenance.executor`. |
| Permissions | `maintenance.read/write/approve/execute/bypass`. |
| Site Settings | Default maintenance policies, min-notice, blackout defaults. |
| Branding | Powers the maintenance page look. |
| Localization | Provides translated announcements. |
| Notifications | Delivers T-minus notices and completion messages. |
| Audit Logs | Every state transition is an audit event. |
| Analytics | Read-only consumer; excludes maintenance windows from availability SLIs. |
| Dashboard | Shows scheduled windows and current status. |
| API Platform | Sends `503` + `Retry-After` + problem+json body during API maintenance. |
| Billing | SLA credits auto-computed from unplanned outage windows. |
| Administration | Admin UI for CRUD, approvals, execution. |
| Future AI Platform | AI provider outages trigger feature maintenance automatically. |

---

## 9. REST API Architecture

Base: `/api/v1/maintenance`.

| Method | Path | Purpose | AuthZ |
|---|---|---|---|
| POST | `/windows` | Create window (draft) | `maintenance.write` |
| PATCH | `/windows/:id` | Update draft | `maintenance.write` |
| POST | `/windows/:id/submit` | Submit for approval | `maintenance.write` |
| POST | `/windows/:id/approve` | Approve | `maintenance.approve` |
| POST | `/windows/:id/activate` | Activate (or schedule) | `maintenance.execute` |
| POST | `/windows/:id/deactivate` | Deactivate early | `maintenance.execute` |
| POST | `/windows/:id/rollback` | Trigger rollback plan | `maintenance.execute` |
| POST | `/windows/:id/recovery/run` | Trigger recovery plan | `maintenance.execute` |
| GET | `/windows/:id` | Details + timeline | `maintenance.read` |
| GET | `/status` | Current effective state for caller's scope | public (safe subset) |
| GET | `/calendar` | Range + scope filters | `maintenance.read` |
| GET | `/affected-services` | Live impact map | `maintenance.read` |
| GET | `/history` | Past windows, filterable | `maintenance.read` |
| GET | `/recovery/:id/status` | Recovery job status | `maintenance.read` |

`/status` is the hot path — cached at edge for 5 s, returns minimum needed to render UI.

---

## 10. Database Design

Postgres, `public` schema, RLS on. Every table has `tenant_id` (nullable for platform-scoped).

```
maintenance_windows(
  id uuid pk, tenant_id uuid, type text, status text, severity text,
  title text, body_i18n_key text,
  scope jsonb,          -- {global|region|tenant|module|feature, targets:[]}
  mode text,            -- down|read_only|degraded
  starts_at timestamptz, ends_at timestamptz, max_duration_seconds int,
  timezone text, rrule text,
  affected_services text[], affected_modules text[],
  policy_id uuid, incident_id text,
  created_by uuid, created_at timestamptz, updated_at timestamptz,
  version int not null default 1
)

maintenance_versions(window_id, version, snapshot jsonb, created_at)  -- immutable

maintenance_schedules(id, window_id, next_run_at, last_run_at, cron/rrule)

maintenance_affected_services(window_id, service, mode, order_in_plan)

maintenance_policies(id, name, required_approvers int, required_roles text[],
  min_notice_minutes int, allowed_windows jsonb, blackout jsonb, comms_template_id)

maintenance_approvals(id, window_id, approver_id, role, decision, comment, created_at)

maintenance_notifications(id, window_id, phase text, channel, audience jsonb,
  scheduled_at, sent_at, notification_id) -- notification_id → notifications module

maintenance_recovery_plans(id, window_id, steps jsonb, timeout_seconds int)
maintenance_rollback_plans(id, window_id, steps jsonb, timeout_seconds int)
maintenance_plan_runs(id, plan_id, kind text, status text, step_index int,
  logs jsonb, started_at, ended_at)

maintenance_exceptions(id, window_id, kind text, value text) -- user, role, ip_cidr, api_key

maintenance_history(id, window_id, event text, actor_id, at timestamptz, details jsonb)
maintenance_audit_ref(window_id, audit_log_id)  -- pointer, no duplication
```

Indexes: `(status, starts_at)`, `(tenant_id, starts_at)`, GIN on `scope`, GIN on `affected_services`.

Grants: `SELECT` to `authenticated` on `windows`/`status` view only; all writes via service_role through edge functions. Public status served by anon-safe view `v_maintenance_public_status`.

---

## 11. Folder Structure

```
modules/maintenance/
├── controllers/       REST handlers (windows, approvals, execution, status)
├── services/          Application services orchestrating lifecycle
├── repositories/      Postgres, Redis, edge-KV adapters
├── entities/          Domain entities and state machine
├── dto/               Versioned request/response DTOs
├── validators/        Zod schemas for windows, plans, exceptions
├── middleware/        Enforcement guard, bypass resolver, tenant scope, rate limit
├── scheduler/         RRULE expander, activation/deactivation jobs, blackout check
├── recovery/          Recovery plan runner, step registry, idempotency keys
├── rollback/          Rollback plan runner, safety interlocks
├── notifications/     Comms builder, T-minus scheduler, status page publisher
├── status/            Effective-state resolver, cache manager, /status endpoint
├── events/            CloudEvent emitter/consumer, SIEM & incident-tool bridges
├── routes/            HTTP routing table
├── config/            Policies, default templates, feature flags
├── tests/             Unit, integration, chaos, regression suites
└── shared/            State machine, hashing, i18n helpers, timezone utils
```

---

## 12. Validation Rules

- **Schedules** | RRULE parseable; `ends_at > starts_at`; `max_duration_seconds` ≤ policy cap.
- **Windows** | required scope + type + rollback plan (unless read-only); notice ≥ policy min unless emergency+incident_id.
- **Approvals** | approver has required role; cannot self-approve unless policy allows and audit tagged.
- **Affected services** | must exist in service registry; dependencies auto-added.
- **Policies** | at least one approver role; `min_notice` ≤ 30 d.
- **Rollback / Recovery plans** | each step declares `idempotency_key`, `timeout`, `on_failure` (`abort|continue|retry(n)`).
- **Notifications** | template exists in Email Template module; audience non-empty; T-minus offsets unique.
- **Exceptions** | user ids exist; IP CIDR valid; total bypass entries ≤ 1000 per window.

---

## 13. Security

- **RBAC** | `maintenance.read`, `.write`, `.approve`, `.execute`, `.bypass`, `.admin` from RBAC module.
- **Emergency override** | on-call role can execute without approval when `incident_id` provided; post-hoc approval required within 24h or window auto-flagged.
- **Administrative access** | `super_admin` bypasses all except `full_system`.
- **Organization isolation** | tenant-scoped windows enforced by RLS; cross-tenant reads require `super_admin` and are audited.
- **Audit logging** | every state transition, plan run, bypass grant emits an audit event via the Audit Logs module.
- **Secure recovery** | plan steps run with least privilege service accounts; secrets fetched from vault at runtime, never stored in the plan.
- **Signed activations** | operator issues a signed activation token (Ed25519) that the edge guard validates before enforcing.
- **OWASP ASVS L2** | input validation, output encoding, rate-limited control APIs, no state changes via GET.

---

## 14. Performance

- **Read-only optimization** | dedicated read replica route; app strips write UI on `read_only` mode.
- **Caching** | `/status` cached at edge for 5 s; stale-while-revalidate 30 s.
- **Graceful degradation** | degraded mode returns cached responses for read endpoints; disables non-critical writes.
- **Traffic routing** | rolling maintenance drains one region at a time via weighted routing at CDN.
- **Edge caching** | maintenance page pre-rendered per locale/tenant and stored at edge; near-zero origin load during full outage.
- **Database optimization** | R/O mode enforces `default_transaction_read_only=on` on a dedicated app role.
- **Horizontal scaling** | control API and status endpoint stateless; scale on QPS.
- **Load balancing** | health-check endpoint (`/healthz`) always bypasses maintenance so LBs keep instances in rotation.

Targets: `/status` p95 < 30 ms at edge; enforcement propagation < 5 s globally.

---

## 15. Monitoring

- **Maintenance progress** | current phase, elapsed, ETA delta vs plan.
- **Affected services** | error rate, latency, saturation per service.
- **Deployment health** | canary comparison (baseline vs candidate) for percentile latency and error rate.
- **System availability** | real-user monitoring; SLO burn rate.
- **Recovery progress** | step-by-step status, retries, backlog drained.
- **Rollback success** | success rate, MTTR.
- **Error rates** | 4xx/5xx, unhandled exceptions, queue DLQ.
- **Infrastructure health** | node/pod status, DB replication lag, cache hit ratio.

Alerts: enforcement propagation lag > 10 s; window overrunning `max_duration` by 10%; rollback failure; unexpected traffic hitting maintained scope.

---

## 16. Logging & Auditing

Operational logs → `service_logs`; governance events → `audit_logs`.

- **Maintenance logs** | phase transitions, timings.
- **Activation logs** | who, when, from where, signed token id.
- **Rollback logs** | trigger reason, steps executed, outcome.
- **Recovery logs** | plan runs, per-step timings, retries.
- **Security logs** | bypass grants, emergency overrides, failed activations.
- **Approval logs** | approver, comment, hash of approved snapshot.
- **Operational logs** | scheduler decisions, conflict resolutions.
- **Audit logs** | one immutable record per state transition, linked via `maintenance_audit_ref`.

---

## 17. Event-Driven Architecture

Topic: `maintenance.*`. All events are CloudEvents with `subject=window:{id}`.

| Event | Consumers |
|---|---|
| `maintenance.window.scheduled` | Notifications (T-minus), status page, calendar |
| `maintenance.window.approved` | Deploy pipeline (freeze rules), notifications |
| `maintenance.window.started` | Edge guard (enforce), monitoring (mute expected alerts), analytics (SLI exclusion) |
| `maintenance.window.activated` | Edge KV updater, status page, notifications |
| `maintenance.window.updated` | Status page, notifications (delta notice) |
| `maintenance.window.completed` | Edge guard (release), analytics, notifications, RCA drafter |
| `maintenance.rollback.initiated` | Incident tool, on-call pager, deploy pipeline |
| `maintenance.rollback.completed` | Notifications, RCA |
| `maintenance.recovery.started` | Monitoring (recovery dashboard), notifications |
| `maintenance.recovery.completed` | Analytics (MTTR), notifications, audit |
| `maintenance.window.cancelled` | Notifications (cancellation), status page cleanup |

Consumers are idempotent by event id. Bus: Postgres LISTEN/NOTIFY today, Kafka when > 5k events/sec sustained.

---

## 18. Integration Strategy

| Module | Integration point |
|---|---|
| Users | Bypass audience, targeted notifications |
| Organizations | Tenant scope, blackout windows |
| Roles / Permissions | AuthZ gates on every mutating API |
| Site Settings | Global defaults, min notice, brand fallback |
| Branding | Maintenance page assets |
| Localization | Message templates |
| Notifications | Comms delivery |
| Audit Logs | Immutable trail |
| Dashboard | Live status widget, upcoming windows |
| Analytics | SLI exclusions during planned windows |
| API Platform | 503 + `Retry-After` header; problem+json body |
| Billing | Auto SLA credits for unplanned windows |
| Integrations | Webhook subscribers to `maintenance.*` for enterprise |
| Administration | Full CRUD and execution UI |
| Future AI Platform | Auto-scoped feature maintenance on provider outages |

---

## 19. Testing Strategy

- **Unit** | state machine, RRULE expansion, scope resolution, bypass evaluator.
- **Integration** | full lifecycle happy path per type; approval matrix; RLS tenant isolation.
- **Workflow** | scheduled + rolling + canary end-to-end in staging with synthetic tenants.
- **Rollback** | inject failure at each pre-check and verification step; verify auto-rollback fires.
- **Recovery** | plan idempotency (run each step twice), step failure isolation.
- **Performance** | `/status` at 20k QPS from edge; enforcement propagation lag under load.
- **Security** | bypass cannot be forged; unsigned activation rejected; RBAC matrix; log-injection tests.
- **Chaos engineering** | kill Redis mid-window (fail-safe allow), partition region, DB failover, notification outage during T-minus.
- **Regression** | snapshot the state machine transitions; block breaking changes.

CI gates: chaos suite required weekly; rollback drill quarterly.

---

## 20. Scalability

- **Millions of users** | enforcement at edge means origin never sees blocked traffic.
- **Enterprise customers** | per-tenant windows and blackout windows enforce isolation.
- **Multi-tenant** | RLS + tenant-scoped rules; noisy-tenant cannot affect others.
- **Global regions** | region-scoped windows; per-region edge KV replicas.
- **Multi-region deployments** | rolling maintenance orchestrates region-by-region drain and refill.
- **Zero-downtime releases** | blue-green switch is a single rule flip on the router; canary uses weighted rules.
- **Horizontal scaling** | control API and status endpoint stateless.
- **Microservices migration** | current in-app module exposes stable HTTP + event contracts; extraction to a `maintenance-service` is lift-and-shift.

---

## 21. Common Anti-Patterns

| Anti-pattern | Consequence | Mitigation |
|---|---|---|
| Manual activation only | Human error, slow response | Scheduler + signed automated activation |
| No rollback strategy | Long outages | RollbackPlan required to reach `approved` |
| No recovery plan | Broken state after window | RecoveryPlan required and rehearsed |
| Hardcoded maintenance page | No localization/branding | Edge-rendered from templates + tokens |
| Ignoring user communication | Trust loss | Policy-enforced T-minus notifications |
| Weak approval process | Change-management failure | RBAC + policy engine + audit |
| No health verification | Silent brokenness | Post-activation synthetic + RUM checks |
| Poor monitoring | Blind windows | Dedicated dashboards + SLO burn alerts |
| Maintenance flag as boolean | No scoping | Rule-based engine with scope + mode |
| Control plane single point of failure | Total outage risk | Fail-safe allow + edge KV mirror + Postgres SoT |

---

## 22. Enterprise Best Practices

- **SRE** | error budgets drive freeze decisions; every window has SLO impact assessment.
- **Operational excellence** | rehearsed runbooks; game days; post-mortems blameless and public internally.
- **Maintenance governance** | policy-as-code; approval matrix versioned; changes audited.
- **Deployment strategy** | prefer canary, then blue-green, then rolling; full outage only when unavoidable.
- **Disaster recovery** | RTO/RPO documented per module; rollback drills quarterly; cross-region failover annually.
- **Performance** | edge-first enforcement; caches survive control-plane outages.
- **Security** | signed activations, least-privilege plan execution, secrets from vault.
- **Scalability** | stateless control API; event-driven enforcement.
- **Maintainability** | state machine is data; new maintenance types are config, not code.

---

## 23. Implementation Roadmap

### Phase 1 | Foundation
- Objectives: single global kill switch + read-only mode + edge status.
- Deliverables: `maintenance_windows`, `/status` endpoint, edge guard, admin CRUD.
- Dependencies: RBAC, Audit Logs.
- Priority: P0 | Complexity: M.
- Validation: activation propagation < 5 s; fail-safe verified in chaos test.

### Phase 2 | Scheduling & Notifications
- Objectives: planned windows with comms.
- Deliverables: scheduler, RRULE, T-minus notification pipeline, calendar UI.
- Dependencies: Notifications, Email Templates.
- Priority: P0 | Complexity: M.

### Phase 3 | Scopes & Bypass
- Objectives: tenant/region/module/feature scoping; bypass audiences.
- Deliverables: rule engine, scope resolver, exceptions, tenant scoping in RLS.
- Dependencies: Multi-tenant module.
- Priority: P0 | Complexity: L.

### Phase 4 | Rollback & Recovery
- Objectives: safe reversibility.
- Deliverables: plan runners, step registry, idempotency, drills.
- Priority: P1 | Complexity: L.
- Validation: quarterly rollback drill passes.

### Phase 5 | Deployment Strategies
- Objectives: blue-green + canary orchestration.
- Deliverables: weighted rules, canary metrics comparator, auto-abort thresholds.
- Priority: P1 | Complexity: L.

### Phase 6 | Status Portal & Enterprise
- Objectives: public status page, SLA credit automation, webhook subscribers.
- Deliverables: status page, billing hook, integration webhooks.
- Priority: P2 | Complexity: M.

### Phase 7 | Autonomy
- Objectives: AI-assisted scheduling and auto-remediation.
- Deliverables: anomaly-triggered windows, predictive scheduler, self-healing hooks.
- Dependencies: Future AI Platform, Observability.
- Priority: P2 | Complexity: L.

---

## 24. Future Readiness

- **AI-powered scheduling** | learns tenant traffic patterns and proposes windows with minimal user impact.
- **Predictive failure detection** | anomaly signals auto-open a `pending_approval` emergency window with pre-filled scope and plan.
- **Autonomous recovery** | recovery plans executed without human trigger when confidence > threshold; humans in the loop for high-blast-radius steps.
- **Self-healing infrastructure** | integrate with Kubernetes operators and service mesh to reroute around unhealthy pods automatically, recording the action as a micro-maintenance event.
- **Intelligent traffic routing** | per-request scope evaluation at edge (Wasm filter) for fine-grained shifting.
- **Cross-region failover** | one command promotes DR region; maintenance module coordinates DNS/routing/comms.
- **Kubernetes-native operations** | CRDs for MaintenanceWindow so GitOps tools (Argo/Flux) can declare windows in-repo.
- **Service mesh integration** | Istio/Linkerd policies generated from rules; enforcement moves closer to the workload.
- **Enterprise status portal** | white-labelled per tenant with subscribe-by-email/SMS and RSS.
- **Fully automated orchestration** | end-to-end: predict → plan → approve (policy) → notify → execute → verify → recover, with humans overseeing rather than driving.

Stable contracts (`/status`, `maintenance.*` events, plan step registry) make each of these additive.
