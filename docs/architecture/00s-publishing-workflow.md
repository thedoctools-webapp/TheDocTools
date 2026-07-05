# Publishing Workflow Architecture

Owner: Principal Architecture | Workflow Platform
Audience: Senior engineers, tech leads, editorial ops, security, SRE
Horizon: 2026 -> 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase: Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno) | Zod validation | Sentry + PostHog | future Redis + queue workers

The Publishing Workflow Engine is the single, reusable governance layer that moves any platform resource (pages, posts, forms, templates, media, plugin resources, billing documents) through a declarative state machine from creation to archival. It is workflow-driven, event-ready, and RBAC-aware, and it is designed to remain relevant through 2030.

---

## 1. Publishing Workflow Overview

### 1.1 Purpose
Provide a **unified, configurable, auditable lifecycle** for every publishable resource in the platform. One engine, one API surface, one audit trail, N resource types.

### 1.2 Business value
- Editorial control: enforce editorial standards without ad-hoc code per module.
- Time-to-publish: parallel/sequential approvals with SLAs cut review latency.
- Compliance: complete audit trail (who approved what, when, why) for SOC 2 / ISO 27001 / GDPR.
- Enterprise sales: multi-tenant, multi-step approval flows are table stakes for enterprise CMS RFPs.

### 1.3 Technical value
- Removes hardcoded status enums scattered across modules.
- Eliminates duplicated approval/scheduling/notification code.
- Provides a stable API for future plugins, workflow automation, and event bus.
- Decouples state (what) from transitions (how) from actions (side effects).

### 1.4 Enterprise governance
- Segregation of duties: author != approver != publisher enforceable per workflow.
- Configurable retention (draft, published, archived) aligned to legal holds.
- Full audit chain via `audit_logs` (module 11) with immutable append.

### 1.5 Editorial process
Author -> Reviewer -> Approver -> Scheduler -> Publisher, with optional revision loops, escalations, and delegated approvers. Every step is configurable per workflow template.

### 1.6 Supported platform resources
Pages, posts, categories, tags, dynamic forms (via `form_versions`), content templates (via `template_versions`), media items, marketplace listings, docs, roadmap items, billing documents (invoices/quotes), and any future module that opts in by declaring a `resource_type` and a workflow template binding.

---

## 2. Overall Architecture

```
+-----------------------------------------------------------------------+
|                              Frontend                                  |
|  React + TypeScript | Workflow UI kit (StateBadge, ApprovalPanel,      |
|  TimelineDrawer, ScheduleDialog) | React Query cache                   |
+-----------------------------------------------------------------------+
                    |                                   ^
                    v                                   |
+-----------------------------------------------------------------------+
|                          REST API (PostgREST + Edge Fns)               |
|  /workflows /instances /transitions /approvals /schedules /history     |
+-----------------------------------------------------------------------+
                    |
                    v
+-----------------------------------------------------------------------+
|                       Workflow Engine (Application Layer)              |
|  StateMachine | TransitionResolver | GuardEvaluator | ActionRunner     |
|  ApprovalOrchestrator | Scheduler | NotificationDispatcher             |
+-----------------------------------------------------------------------+
     |             |                |                |             |
     v             v                v                v             v
+--------+  +-----------+  +----------------+  +----------+  +----------+
| Postgres| | Version    |  | Notifications  |  | Activity |  | Audit    |
| (state, | | Control    |  | (module 8)     |  | Timeline |  | Logs     |
| history)| | (00c/04)   |  |                |  | (00l)    |  | (11)     |
+--------+  +-----------+  +----------------+  +----------+  +----------+
                    |
                    v
+-----------------------------------------------------------------------+
| Background: pg_cron scheduler | Edge fn `workflow-scheduler` |         |
| Future: Redis + queue workers | Event Bus | Webhooks (13)              |
+-----------------------------------------------------------------------+
```

Integration contracts:
- **CMS / Forms / Templates** call `workflow.start(resource_type, resource_id, template_slug)` on create.
- **Version Control** creates a new version row on every publish transition; workflow stores `version_id` on the instance.
- **Dynamic Forms** treat `form_versions.status` as a mirror of workflow state (single source: workflow instance).
- **Notifications** subscribes to workflow domain events (`workflow.transitioned`, `workflow.approval_requested`).
- **Activity Timeline** consumes the same events for UI display.
- **Audit Logs** receives structured `log_audit(...)` calls from `ActionRunner`.
- **Analytics / Dashboard** reads materialized views `mv_workflow_throughput`, `mv_pending_reviews`.
- **Future Workflow Automation** subscribes to the same event stream; workflow definitions become nodes in a larger automation graph.

---

## 3. Workflow Lifecycle

| Stage | Trigger | Outcome |
|---|---|---|
| Creation | Author creates resource | `workflow_instances` row inserted, state=`draft`, version 0 |
| Draft | Manual edits | Autosave writes to `resource_drafts`; workflow untouched |
| Auto Save | Debounced client save | Draft snapshot every N seconds; does not transition |
| Review (internal) | Author submits | Transition `draft -> pending_review`; assignees notified |
| Editorial Review | Reviewer opens | Transition `pending_review -> in_review`; SLA timer starts |
| Approval | Approver acts | Transition `in_review -> approved` (records approver) |
| Rejection | Approver acts | Transition `in_review -> rejected` (terminal or loop) |
| Revision Request | Reviewer acts | Transition `in_review -> needs_changes`; back to author |
| Scheduled Publishing | Publisher sets `publish_at` | Transition `approved -> scheduled`; `schedules` row created |
| Publishing | Scheduler or manual | Transition `scheduled|approved -> published`; version promoted |
| Unpublishing | Publisher acts | Transition `published -> approved` (or `archived`) |
| Archiving | Admin acts | Transition `* -> archived`; resource hidden from public reads |
| Restoring | Admin acts | Transition `archived -> draft` (new version) |
| Deletion | Admin acts | Soft delete: `deleted_at` set; hard delete only via retention job |

All transitions are executed by the engine, never by direct table updates from callers.

---

## 4. Workflow States

Standard states (extensible per template):

| State | Purpose | Terminal? |
|---|---|---|
| `draft` | Author working; not visible to reviewers | no |
| `pending_review` | Submitted, waiting for a reviewer to pick up | no |
| `in_review` | A reviewer/approver is actively evaluating | no |
| `needs_changes` | Sent back to author with comments | no |
| `approved` | Cleared for publish; not yet public | no |
| `scheduled` | Publish job queued for future `publish_at` | no |
| `published` | Public / live | no |
| `expired` | Passed `unpublish_at`; auto-unpublished | no |
| `archived` | Removed from public + editorial surfaces; retained | no |
| `rejected` | Approver refused; may loop or terminate per template | no/yes |
| `cancelled` | Author or admin abandoned the workflow instance | yes |
| Custom | Tenant/module-defined (e.g., `legal_review`, `translation`) | configurable |

States are stored as strings (not a hardcoded enum) so plugins and tenants can extend without migrations. Validity is enforced by the workflow template, not the column.

---

## 5. Workflow Engine

Configurable, declarative, JSON-defined.

### 5.1 State machine
- Nodes = states, edges = transitions.
- Transition definition: `{ from, to, action, guards[], actions[], approvals?, schedule? }`.
- Engine is a **deterministic FSM**: given (instance, event, actor), it computes the next state or returns a typed error.

### 5.2 Transitions
- `action` is the verb the user invoked (`submit`, `approve`, `reject`, `request_changes`, `schedule`, `publish`, ...).
- Multiple transitions may share `from` with different `action` -> `to` pairs.

### 5.3 Business rules (guards)
Guards are pure predicates evaluated server-side:
- Permission guard (`has_permission(actor, slug)`).
- Ownership guard (`actor == resource.created_by`).
- Field completeness guard (Zod schema against resource snapshot).
- Custom guard (module-registered function referenced by slug).

Guards return `{ ok: true }` or `{ ok: false, reason }`. A transition passes only if **all** guards return ok.

### 5.4 Approval chains
Declared on a transition:
```
approvals: {
  mode: "sequential" | "parallel" | "quorum",
  quorum: 2,                      // for quorum mode
  steps: [
    { role: "editor" },
    { role: "legal", optional_if: "resource.category != 'contract'" },
    { user_group: "eic" }
  ],
  deadline_hours: 48,
  on_deadline: "escalate" | "auto_approve" | "auto_reject" | "notify"
}
```

### 5.5 Conditions
JSONLogic-style expressions over `{ resource, actor, tenant, now }`. Same grammar as forms (00p) and templates (00q) for consistency.

### 5.6 Actions (side effects)
Executed on entry to a state or on transition:
- `notify(template, audience)`
- `snapshot_version()`
- `publish_to_public()`
- `webhook(name)`
- `run_edge_function(name, payload)`
- Custom actions from a registry.

Actions are queued via an outbox pattern (see 5.9) to guarantee at-least-once execution.

### 5.7 Manual vs automatic
- Manual: user-invoked (`approve`, `reject`).
- Automatic: engine-invoked on schedule (`publish` at `publish_at`) or on event (`expire` at `unpublish_at`).

### 5.8 Workflow templates
Stored in `workflow_templates` as versioned JSON. Bound to `(tenant_id, resource_type)` with optional `category_id` scoping. Instances snapshot the template version at start so mid-flight edits do not break running items.

### 5.9 Outbox
`workflow_outbox(id, instance_id, event, payload jsonb, status, attempts, next_run_at)` guarantees that side effects survive engine crashes and enables retries with exponential backoff + jitter.

---

## 6. Workflow Data Model

Core entities (all in `public` schema, all with RLS + GRANTs, all `timestamptz` UTC).

### 6.1 `workflow_templates`
| Field | Type | Purpose |
|---|---|---|
| id | uuid pk | Template identity |
| tenant_id | uuid | Multi-tenant isolation (module 16) |
| slug | text | Human-stable key, unique per tenant |
| name | text | Display name |
| resource_type | text | e.g., `blog_post`, `page`, `form`, `template` |
| definition | jsonb | States, transitions, guards, actions |
| version | int | Immutable revision (semver-like) |
| status | text | `draft` \| `active` \| `deprecated` |
| created_by / updated_by | uuid | Actor refs |
| created_at / updated_at | timestamptz | |

### 6.2 `workflow_instances`
| Field | Type | Purpose |
|---|---|---|
| id | uuid pk | Instance identity |
| tenant_id | uuid | Isolation |
| template_id | uuid | Snapshot ref |
| template_version | int | Snapshot version (freeze) |
| resource_type | text | Polymorphic pointer type |
| resource_id | uuid | Polymorphic pointer id |
| current_state | text | FSM state |
| previous_state | text | For UI, undo, analytics |
| next_state | text \| null | Set during in-flight transitions (2PC) |
| version_id | uuid | Current version in version control (00c) |
| assigned_users | uuid[] | Active assignees |
| assigned_roles | text[] | Role-based routing |
| priority | text | `low` \| `normal` \| `high` \| `urgent` |
| due_date | timestamptz | Editorial SLA |
| publish_at | timestamptz | Scheduled publish |
| unpublish_at | timestamptz | Auto-expire |
| metadata | jsonb | Free-form (locale, campaign, etc.) |
| created_by / updated_by | uuid | |
| created_at / updated_at | timestamptz | |

Indexes: `(tenant_id, resource_type, current_state)`, `(assigned_users) using gin`, `(publish_at) where current_state='scheduled'`, `(unpublish_at) where current_state='published'`.

### 6.3 `workflow_transitions_log`
Append-only history of every attempted transition: `(id, instance_id, actor_id, action, from_state, to_state, guards_result jsonb, comment, created_at)`.

### 6.4 `workflow_approvals`
| Field | Purpose |
|---|---|
| id | pk |
| instance_id | fk |
| step_index | int | Position in chain |
| approver_id | uuid | Actual actor |
| required_role / required_user_group | text | Requirement snapshot |
| decision | text | `pending` \| `approved` \| `rejected` \| `abstained` \| `escalated` |
| comment | text | |
| decided_at | timestamptz | |
| due_at | timestamptz | Deadline |

### 6.5 `workflow_schedules`
`(id, instance_id, kind, run_at timestamptz, timezone text, recurrence jsonb, status, last_error, attempts)` where `kind IN ('publish','unpublish','reminder')`.

### 6.6 `workflow_comments`
Threaded editorial comments tied to an instance and optionally a version diff hunk.

### 6.7 `workflow_outbox`
Section 5.9.

All tables ship with the standard four-step migration (CREATE -> GRANT -> ENABLE RLS -> CREATE POLICY) per project rules.

---

## 7. Folder Structure

```
src/modules/publishing/
  workflow/
    states/               # State catalog + display metadata
    transitions/          # Transition definitions, guards, actions
    engine/
      stateMachine.ts     # Pure FSM (no I/O)
      transitionResolver.ts
      guardEvaluator.ts
      actionRunner.ts
      approvalOrchestrator.ts
    controllers/          # Thin HTTP/edge fn adapters
    services/             # Application services (use cases)
    repositories/         # Postgres access (Repository pattern)
    validators/           # Zod schemas per action payload
    policies/             # RBAC + ownership checks
    notifications/        # Workflow-specific notification builders
    history/              # Read models over transitions_log
    scheduler/            # pg_cron bindings + edge fn dispatcher
    api/                  # REST route wiring
    database/             # SQL migrations, RLS policies, indexes
    tests/                # Unit + integration + pgTAP
    shared/               # Types, errors, event schemas
    config/               # Default templates, feature flags
```

Rationale:
- `engine/` is pure and testable in isolation.
- `services/` orchestrate; `repositories/` handle I/O -> keeps Clean Architecture layers.
- `policies/` centralize authorization so RLS and app checks stay aligned.
- `scheduler/` isolates the time-based subsystem for independent scaling.

---

## 8. Approval System

- **Single approver**: chain of length 1.
- **Multiple approvers**: chain of length N.
- **Sequential**: step i+1 opens only after step i approves.
- **Parallel**: all steps opened simultaneously; instance advances when all decide.
- **Quorum**: parallel with `quorum` threshold (e.g., 2 of 3).
- **Role-based**: any user with role X satisfies the step.
- **Team approval**: any active member of team T satisfies the step.
- **Escalation**: on `due_at` expiry, engine re-routes to `escalate_to` (role, user, or manager chain via `users_teams` module 03).
- **Deadlines**: `deadline_hours` from step open; reminders at 50% and 90% via `workflow_schedules` kind=`reminder`.
- **Comments**: required if `decision='rejected'` or `needs_changes` (guard-enforced).
- **History**: full chain visible in Timeline; immutable in `workflow_approvals` + `workflow_transitions_log`.

---

## 9. Scheduling System

- `publish_at` / `unpublish_at` stored as `timestamptz` (UTC); UI renders in tenant/user timezone.
- Timezone stored per schedule for recurring rules (DST-aware).
- Recurrence via RFC 5545 RRULE JSON (`FREQ`, `BYDAY`, `UNTIL`).
- Automatic expiration: scheduler transitions `published -> expired` at `unpublish_at`.
- Holiday rules: tenant-level `holiday_calendars` table; scheduler skips or defers based on template config.
- Business hours: template may declare `publish_within_business_hours=true`; scheduler shifts to next window.
- Retry strategy: exponential backoff (30s, 2m, 10m, 1h, 6h, 24h) with jitter, max 6 attempts; failures write to `workflow_outbox.last_error` and raise Sentry.
- Runner: initially `pg_cron` -> edge function `workflow-scheduler` every minute; migrates to Redis + queue workers when throughput exceeds 1k tx/min.

---

## 10. Notifications

Emit domain events; module 8 renders channels (in-app, email, digest, future push):

| Event | Audience |
|---|---|
| `workflow.draft_created` | Author (self-confirm), team leads (opt-in) |
| `workflow.review_requested` | Assigned reviewers |
| `workflow.approval_required` | Current approval step actors |
| `workflow.approved` | Author, next-step actors |
| `workflow.rejected` | Author (with reason) |
| `workflow.changes_requested` | Author (with comments) |
| `workflow.scheduled` | Author, publisher role |
| `workflow.published` | Author, subscribers, tenant broadcast (opt-in) |
| `workflow.expired` | Author, editors |
| `workflow.archived` | Author, admin log |
| `workflow.assignment_changed` | New + old assignees |
| `workflow.reminder` | Actor with pending action, at T-50% and T-10% of deadline |

Every event carries `{ instance_id, resource_type, resource_id, from_state, to_state, actor_id, tenant_id, correlation_id }` for tracing.

---

## 11. Version Control Integration

- Every `submit` from `draft` snapshots a new **draft version** in `resource_versions` (00c).
- `publish` promotes the current draft version to **published version** and stores its id on the instance.
- `unpublish` keeps the published version but flips the resource's public flag off.
- **Rollback**: admin selects any past published version -> engine creates a new draft version cloned from it and starts a fast-track workflow.
- **Restore** (from archive): engine transitions `archived -> draft` and clones the last known good version.
- **Revision history**: `resource_versions` + `workflow_transitions_log` joined by `version_id`.
- **Change comparison**: JSON diff of version payloads, rendered in Timeline; large diffs stored via `$ref` to Storage (per audit pattern in module 11).
- **Audit trail**: `log_audit('workflow.transition', 'workflow_instance', instance_id, { from, to, diff })` on every transition.

---

## 12. REST API Architecture

Base: `/api/v1/workflows`. All list endpoints cursor-paginate. All mutations accept `Idempotency-Key`.

| Method + Path | Purpose |
|---|---|
| `POST /templates` | Create workflow template |
| `GET /templates?resource_type=&status=` | List templates |
| `POST /instances` | Start workflow (`resource_type`, `resource_id`, `template_slug`) |
| `GET /instances/:id` | Read instance |
| `GET /instances?state=&assignee=&resource_type=&cursor=` | Search |
| `POST /instances/:id/transitions` | Generic transition (`action`, `comment`) |
| `POST /instances/:id/approve` | Approve current step |
| `POST /instances/:id/reject` | Reject with reason |
| `POST /instances/:id/request-changes` | Send back to author |
| `POST /instances/:id/publish` | Immediate publish |
| `POST /instances/:id/schedule` | Set/replace `publish_at` |
| `POST /instances/:id/unschedule` | Clear schedule |
| `POST /instances/:id/archive` | Archive |
| `POST /instances/:id/cancel` | Cancel instance |
| `GET /instances/:id/history` | Transition + approval log |
| `POST /instances/bulk-transition` | Bulk (max 200, idempotent, partial-success response) |

All mutating endpoints route through the engine; direct PostgREST updates on `workflow_instances` are denied by RLS.

---

## 13. Permissions & Security

RBAC slugs (module 2), granted via `role_permissions`:

| Slug | Meaning |
|---|---|
| `workflow.view` | Read instances in scope |
| `workflow.create` | Start a workflow instance |
| `workflow.edit_own` | Edit drafts you authored |
| `workflow.approve` | Act as approver |
| `workflow.reject` | Reject content |
| `workflow.request_changes` | Send back to author |
| `workflow.publish` | Publish or schedule |
| `workflow.unpublish` | Unpublish or expire manually |
| `workflow.archive` | Archive / restore |
| `workflow.manage_templates` | CRUD workflow templates |
| `workflow.manage_states` | Define custom states |
| `workflow.manage_transitions` | Edit transitions |
| `workflow.bypass_approvals` | Emergency publish (super_admin only, audit-logged with justification) |

Ownership rules:
- Authors always see their own instances.
- Reviewers/approvers see instances routed to them or their role/team.
- Tenant isolation via `tenant_id` in every policy: `USING (tenant_id = current_setting('app.tenant_id')::uuid)`.
- Segregation of duties: template may declare `disallow_self_approval=true`; guard rejects `actor_id == created_by`.

---

## 14. Validation

- **State transitions**: engine checks `(current_state, action)` exists in template; otherwise `ERR_INVALID_TRANSITION`.
- **Workflow integrity**: on template save, validator ensures every state is reachable and every non-terminal state has at least one outbound transition.
- **Approval rules**: Zod schema validates chain shape; quorum <= steps.length.
- **Schedule validation**: `publish_at > now()`; `unpublish_at > publish_at`; timezone in IANA set.
- **Duplicate actions**: idempotency key + unique constraint on `(instance_id, action, actor_id, minute_bucket)` prevents double-clicks.
- **Business rules**: guards evaluated server-side; client hints are advisory only.
- **Permission validation**: policies run in both edge fn (fast fail with typed error) and RLS (defense in depth).

Errors follow a typed envelope: `{ code, message, hint, details }` (aligned with module 00h Exception Handling).

---

## 15. Performance

- **Caching**: workflow template JSON cached per (tenant, slug, version) in memory + SWR; invalidated on template publish.
- **Instance list**: server-driven filters + covering indexes; cursor pagination on `(updated_at desc, id)`.
- **Background processing**: outbox drained by scheduler in batches of 100; failures isolated per row.
- **Scheduler**: single edge fn tick per minute; scales to Redis + workers when > 10k pending schedules.
- **Efficient queries**: partial indexes for hot filters (`current_state IN ('pending_review','in_review')`).
- **History archiving**: `workflow_transitions_log` partitioned monthly; > 12 months moved to `workflow_transitions_archive` (mirrors audit pattern).
- **Event processing**: outbox pattern -> at-least-once, dedup by `event_id` at consumers.

Targets:
- Transition end-to-end p95 < 200 ms (excluding external webhooks).
- Scheduler lag p95 < 30 s.
- Approval decision write p95 < 100 ms.

---

## 16. Monitoring

Metrics (PostHog + Sentry + optional Prometheus exposition via edge fn):

| Metric | Type |
|---|---|
| `workflow.transition{from,to,result}` | counter |
| `workflow.pending_reviews{tenant}` | gauge |
| `workflow.approval_time_seconds` | histogram |
| `workflow.publish_failures` | counter |
| `workflow.scheduler_lag_seconds` | gauge |
| `workflow.api_requests{route,status}` | counter |
| `workflow.errors{code}` | counter |
| `workflow.outbox_backlog` | gauge |

Alerts:
- Pending reviews > SLA threshold for 15 min.
- Publish failure rate > 1% over 10 min.
- Scheduler lag > 5 min.
- Outbox backlog > 1000.

Dashboards: throughput, funnel (draft -> published), reviewer leaderboards, SLA compliance.

---

## 17. Logging & Auditing

| Log | Store | Retention |
|---|---|---|
| Workflow transitions | `workflow_transitions_log` | 12 months hot, archive after |
| Approval decisions | `workflow_approvals` | forever (small) |
| Publishing runs | `workflow_outbox` (success/fail) | 90 days |
| Security events (bypass, force-publish) | `audit_logs` | per module 11 |
| Activity feed | derived read model | 90 days |
| Audit trail | `audit_logs` (module 11) | 90d hot / 7y archive |
| Scheduler runs | `workflow_schedules.last_run_at/last_error` | rolling |

Every log entry carries `correlation_id` propagated from the originating request for trace stitching.

---

## 18. Testing Strategy

- **Unit**: pure FSM (`stateMachine.ts`), guards, action reducers. 100% branch coverage.
- **Integration**: services + repositories against a test Postgres schema; fixtures per template.
- **Workflow tests**: scenario DSL (`given draft, when submit, then pending_review; when approve, then approved`).
- **Approval tests**: sequential, parallel, quorum, escalation, deadline expiry.
- **Scheduler tests**: fake clock; verify `publish_at`, `unpublish_at`, recurrence, business-hours shift.
- **Permission tests**: pgTAP asserts every RLS policy against fixture users/roles/tenants.
- **Performance tests**: k6 script for 1k concurrent transitions; assert p95 targets.
- **Regression tests**: golden log of transitions on canonical templates; diff on every PR.

---

## 19. Scalability

- **Millions of resources**: partition `workflow_instances` by `tenant_id` hash once > 50M rows; instance table stays lean (metadata offloaded to `resource_versions`).
- **Thousands of editors**: assignment via role/team indirection so hot rows are not overwritten on team changes.
- **Enterprise customers**: per-tenant workflow templates, per-tenant SSO-gated approvers, per-tenant retention.
- **Marketplace**: plugin workflows registered as templates with `origin='marketplace'` and sandboxed guard/action execution.
- **Workflow Automation**: engine emits events; automation engine composes multiple workflows into pipelines.
- **White-label**: template naming/branding per tenant; no cross-tenant reads.
- **Multi-tenancy**: enforced by `tenant_id` + RLS + GUC (module 16).
- **Microservices migration**: engine is already a bounded context; can be lifted to a standalone service behind the same REST contract by replacing repositories with HTTP clients.

---

## 20. Common Anti-Patterns

| Anti-pattern | Symptom | Avoidance |
|---|---|---|
| Hardcoded workflows | Per-module status enums, scattered `if state ==` | One engine, JSON templates, plugin registry |
| No approval process | Publish button open to authors | Enforce `disallow_self_approval` + RBAC slugs |
| No scheduling | Manual publish only | First-class `publish_at` + scheduler subsystem |
| No rollback | Broken publish sticks | Version snapshot on every publish + `restore_version` action |
| Complex state logic | Nested conditionals in controllers | Declarative guards + pure FSM |
| Missing audit trail | Cannot answer "who approved this?" | Mandatory `log_audit` on every transition |
| Poor notification design | Reviewer floods, digest gaps | Per-type preferences (module 8) + reminder cadence |
| No workflow templates | Copy-paste per module | Central template registry with versioned JSON |

---

## 21. Enterprise Best Practices

- **Workflow design**: keep templates small; compose via sub-workflows rather than mega state graphs.
- **Architecture**: engine is pure; I/O at the edges; outbox for side effects.
- **Governance**: template changes require `workflow.manage_templates` + audit + change ticket link in metadata.
- **Security**: bypass and force-publish require justification field; alert security channel on use.
- **Performance**: indexes co-designed with query patterns; pre-aggregate dashboards.
- **Scalability**: partition early, cache templates, drain outbox in parallel workers.
- **Maintainability**: one FSM file per template stored in DB, mirrored to git for review; PR diff visualizes state graph.
- **Developer experience**: `workflow.simulate(template, events[])` returns the trace without side effects for testing and docs.
- **Operational excellence**: runbook per alert; scheduler self-heals via retries; every failure creates an actionable Sentry issue.

---

## 22. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-2)
- Objectives: schema + RLS + template loader.
- Deliverables: migrations for `workflow_templates`, `workflow_instances`, `workflow_transitions_log`; policies; seed default `blog_post` template.
- Dependencies: RBAC (02), Audit (11).
- Priority: P0. Complexity: M.
- Validation: pgTAP passes; can insert instance via engine only.

### Phase 2 - Engine Core (Weeks 3-4)
- Objectives: pure FSM, transition resolver, guard evaluator.
- Deliverables: `engine/` package + 100% unit tests.
- Dependencies: Phase 1.
- Priority: P0. Complexity: M.
- Validation: simulator reproduces canonical traces.

### Phase 3 - REST + Actions (Weeks 5-6)
- Objectives: REST endpoints, action runner, outbox.
- Deliverables: `/instances`, `/transitions`, `/approvals`; outbox drain fn.
- Dependencies: Phase 2, Notifications (08).
- Priority: P0. Complexity: M.
- Validation: e2e submit -> approve -> publish on blog_post.

### Phase 4 - Approvals & Assignments (Weeks 7-8)
- Objectives: sequential/parallel/quorum, escalation.
- Deliverables: `workflow_approvals` + orchestrator + reminders.
- Dependencies: Users/Teams (03).
- Priority: P1. Complexity: M/H.
- Validation: matrix tests green.

### Phase 5 - Scheduler (Weeks 9-10)
- Objectives: publish/unpublish/expire/reminders.
- Deliverables: `workflow_schedules`, edge fn `workflow-scheduler`, pg_cron binding.
- Dependencies: Phase 3.
- Priority: P1. Complexity: M.
- Validation: fake-clock tests + soak.

### Phase 6 - Versioning + Rollback (Weeks 11-12)
- Objectives: snapshot on submit/publish; restore.
- Dependencies: Version Control (00c).
- Priority: P1. Complexity: M.
- Validation: rollback preserves audit chain.

### Phase 7 - UI Kit (Weeks 13-14)
- Objectives: StateBadge, ApprovalPanel, TimelineDrawer, ScheduleDialog, BulkActions.
- Dependencies: Phases 3-6.
- Priority: P1. Complexity: M.
- Validation: adopted by CMS + Forms + Templates.

### Phase 8 - Templates UI (Weeks 15-16)
- Objectives: visual template editor with state graph.
- Priority: P2. Complexity: H.
- Validation: non-engineers can author a workflow.

### Phase 9 - Multi-tenant + Custom States (Weeks 17-18)
- Objectives: per-tenant templates, custom states, holiday/business-hours rules.
- Dependencies: Multi-tenant (16).
- Priority: P2. Complexity: M.

### Phase 10 - Observability + SLAs (Weeks 19-20)
- Objectives: dashboards, alerts, PostHog funnels.
- Priority: P1. Complexity: M.

### Phase 11 - Marketplace + Plugin Workflows (Weeks 21-22)
- Objectives: signed template packages, sandboxed guards/actions.
- Priority: P2. Complexity: H.

### Phase 12 - Automation & Event Bus (Weeks 23-24)
- Objectives: emit to future event bus, webhooks (13), workflow-of-workflows.
- Priority: P2. Complexity: H.

### Phase 13 - Scale-out (Weeks 25-26)
- Objectives: partition, Redis + workers, read replicas for history.
- Priority: P2. Complexity: H.

### Phase 14 - AI-assist (Weeks 27-28)
- Objectives: suggest reviewers, summarize diffs, draft comments (opt-in).
- Dependencies: AI Model Selection (00r).
- Priority: P3. Complexity: M.

---

## 23. Future Readiness

- **Workflow Automation**: engine events feed a higher-order automation graph (Zapier-class) using the same template grammar.
- **Plugin-defined workflows**: marketplace plugins publish signed template packages; sandboxed guard/action execution.
- **Marketplace resources**: listings, reviews, versions become first-class workflow resources.
- **Billing documents**: invoices, quotes, contracts move through legal/finance approval chains.
- **AI-assisted review**: optional guards call the AI gateway (00r) for policy / brand / legal checks; results attached as advisory approvals.
- **Event-driven architecture**: outbox already produces domain events; future bus (Kafka/Redis Streams) subscribes without engine changes.
- **Webhooks**: module 13 subscribes to workflow events by type + filter.
- **Multi-tenancy**: baked in from Phase 1; SSO-scoped approvers via SAML/OIDC groups.
- **Enterprise customers**: per-tenant retention, custom states, delegated admin, SLA reporting.
- **Microservices**: engine is a bounded context ready to split; stable REST + event contracts protect callers.

---

**Guiding principle**: the workflow engine is the *only* code path that mutates publishable state. Every module, plugin, and future automation asks the engine; the engine asks the template; the template says yes or no. That single invariant is what makes the platform governable, auditable, and evolvable through 2030.
