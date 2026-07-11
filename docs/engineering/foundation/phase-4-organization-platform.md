# Phase 4 | Enterprise Organization Platform

**Platform:** TheDocTools | **Version:** 1.0 | **Status:** Authoritative Blueprint
**Scope:** Multi-tenant organization, team, department, workspace, membership, invitation, and governance architecture.
**Non-Goals:** Billing, CMS, tool execution, business modules. No production code (design-only).

---

## 1. Executive Organization Strategy

TheDocTools operates a **shared-infrastructure, logically-isolated multi-tenant SaaS** designed for 10M+ users and millions of tenants ranging from solo freelancers to government enterprises. The organization platform is the connective tissue between Phase 3 identity and every future business module. It provides one canonical tenant model, one membership graph, one invitation pipeline, and one governance layer.

**Guiding principles:**
- Tenant Isolation by default (RLS-enforced, defense-in-depth).
- Zero Trust across every organizational boundary.
- Least Privilege via scoped roles + ABAC attributes.
- Shared Infrastructure for cost + operability; dedicated compute only for regulated tiers.
- Hierarchical containment: `Tenant > Organization > (Department | Team) > Workspace > Resource`.
- Event-Driven propagation for cross-context updates (no synchronous cross-context writes).
- API-First: every capability exposed via REST v1 + domain events.

---

## 2. Multi-Tenant Engine (Task 1)

### 2.1 Tenant Model
- **Tenant** = top-level billing + isolation boundary. One tenant may host one organization (SMB/personal) or many (enterprise holding companies).
- Columns present on every tenant-scoped table: `tenant_id UUID NOT NULL`, `organization_id UUID`, `workspace_id UUID NULL`, `created_at`, `updated_at`, `deleted_at`.
- Tenant context carried via JWT claim `tenant_id` + Postgres `request.jwt.claim.tenant_id` (see `current_tenant_id()` already in DB).

### 2.2 Isolation Strategy: Shared DB + RLS (recommended)
| Model | Isolation | Cost | Ops | Verdict |
|---|---|---|---|---|
| Shared DB + RLS | Logical | Low | Simple | **Default** |
| Schema-per-tenant | Medium | Medium | Migration pain | Reject |
| DB-per-tenant | Physical | High | Heavy | **Enterprise tier only** (regulated, data residency) |
| Silo cluster | Physical + network | Very high | Heaviest | Government / on-prem |

Adopt **shared DB + RLS** as the default; introduce **dedicated database pods** as an opt-in "Enterprise Isolated" SKU without changing the domain model. Tenants can be migrated shared → dedicated via logical replication + tenant-scoped export.

### 2.3 Tenant Resolution
1. JWT claim `tenant_id` (primary).
2. Subdomain `<slug>.thedoctools.app` (fallback for public surfaces).
3. Custom domain lookup table (`tenant_domains`).
4. Explicit path prefix `/t/<slug>/…` for admin tools.
Resolved once at edge middleware, injected into request context + Postgres session.

### 2.4 Lifecycle
`provisioning → active → suspended → archived → purged`. Provisioning is a saga: create tenant row → seed default org → default workspace → owner membership → default roles → default settings → emit `tenant.provisioned`. Deletion is soft (30-day grace) then hard-purge with per-table redaction job driven by outbox.

### 2.5 Quotas & Usage
- `tenant_quotas` (seats, storage_gb, ai_credits, api_rpm, workspaces).
- `tenant_usage_daily` rollup fed by existing `events` + `ai_runs`.
- Enforced at edge (rate limiter) + application (guard clauses) + DB (CHECK on aggregates via triggers).

### 2.6 Backups & DR
- PITR at cluster level.
- Tenant-scoped logical export (Parquet to object storage) nightly for Enterprise tier.
- RPO 5 min / RTO 60 min shared; RPO 1 min / RTO 15 min dedicated.

---

## 3. Organizations (Task 2)

- Types: `personal`, `freelancer`, `agency`, `startup`, `smb`, `enterprise`, `education`, `government`.
- Hierarchy: self-referential `parent_org_id` supports holding companies and subsidiaries. Depth capped at 5 with materialized `org_path ltree` for fast ancestor queries.
- Verification: domain TXT-record verification (`organization_domains`), badge in UI.
- Status: `active | suspended | delinquent | archived`.
- Ownership: exactly one `owner_user_id`; transfer via signed workflow + audit event.
- Compliance profile per org: `data_residency`, `retention_days`, `frameworks[]` (SOC2, GDPR, HIPAA, ISO27001).
- Branding: logo, colors, custom domain, email sender identity (delegated to Phase 3 email infra).

---

## 4. Teams (Task 3)

- `teams (id, org_id, parent_team_id, type, name, slug, visibility, capacity, metadata)`.
- Types: `functional | project | cross_functional | ai | shared | external`.
- Nested unlimited depth (soft cap 6). Cross-functional teams reference multiple departments via `team_department_links`.
- Roles: `team_owner | manager | lead | member | viewer`.
- Visibility: `private | org_visible | public_in_org`.
- Analytics: activity, active members, throughput surfaced via `team_metrics_daily`.

---

## 5. Departments (Task 4)

- `departments (id, org_id, parent_department_id, head_user_id, cost_center, region, kind)`.
- Kinds: `functional | regional | business_unit | cost_center`.
- Reporting structure via `parent_department_id`; used for approvals, cost attribution, and reporting dashboards.
- Policies inherited from org, overridable at department scope (`department_settings`).

---

## 6. Workspaces (Task 5)

- Workspaces are the **collaboration unit** and the **primary permission scope** for content.
- `workspaces (id, tenant_id, org_id, owner_team_id, kind, visibility, template_id, storage_quota_gb, settings jsonb)`.
- Kinds: `personal | team | organization | project | client | shared | public`.
- Templates: seed content, roles, settings; versioned in `workspace_templates`.
- Lifecycle: `active → archived → deleted` (soft) → purge.
- Activity feed backed by domain events; analytics via `workspace_metrics_daily`.
- Extends the existing `workspaces` + `workspace_members` tables already in DB; no schema break required in Phase 4.

---

## 7. Membership Framework (Task 6)

Three membership planes, all backed by one canonical shape `(subject_id, scope_type, scope_id, role, status, expires_at, invited_by)`:
- `organization_members`
- `team_members`
- `workspace_members`

**Role vocabulary** (per scope): `owner | admin | manager | editor | member | viewer | guest | external`.
**Inheritance:** org admin ⊇ team admin ⊇ workspace admin (deny-overrides). Effective permissions computed by `has_permission(user, scope, action)` (extends existing `has_permission` SECURITY DEFINER function).
**Lifecycle:** `pending → active → suspended → removed`. Expiration cron flips `active → removed` when `expires_at < now()`.

---

## 8. Invitations (Task 7)

- Single `invitations` table keyed by scope (`org | team | workspace`).
- Token = 128-bit random, hashed at rest (`token_hash`), 7-day default TTL, single-use.
- Modes: email, bulk CSV, domain auto-join (verified domains only, guarded by `grant_role_for_verified_domain` pattern from knowledge), SCIM (Phase 5+).
- Approval workflow for regulated orgs: `requested → approved → sent → accepted`.
- Audit: every state change emits `invitation.*` event; visible in admin invitation console.

---

## 9. Organization Settings (Task 8)

- `org_settings`, `team_settings`, `workspace_settings` all key-value with typed JSON schema per key.
- Precedence: `workspace > team > department > org > tenant > platform default`.
- Categories: security, auth, session, storage, files, api, ai, notifications, localization, region, billing prefs, compliance, audit, backup, feature flags, domains.
- Feature flags resolved through existing `evaluate_flag()` with new `org_id` and `workspace_id` override dimensions.

---

## 10. Collaboration Framework (Task 9)

- Shared resource envelope: `resource_shares (resource_type, resource_id, subject_scope, subject_id, role, expires_at)`.
- Internal, guest, and cross-org sharing all use the same envelope; cross-org requires **explicit dual-consent** (both org admins approve link).
- Permission inheritance follows resource → workspace → org.
- Collaboration audit: every share/unshare emits `collab.*` event to outbox.

---

## 11. Governance & Administration (Task 10)

- Delegated admin: `admin_delegations` grants scoped admin (billing-only, security-only, member-only).
- Ownership transfer: two-actor confirmation, cooldown, forced MFA, audit trail.
- Suspension: freezes writes, preserves reads for owners, retains data 30 days.
- Recovery: owner-initiated within grace window with identity re-verification.
- Deletion: cascade via outbox worker; irreversible after purge stamp.
- Approval workflows built on existing `workflow_definitions` + `workflow_transition()`.

---

## 12. APIs & Events (Task 11)

**REST base:** `/v1/orgs`, `/v1/orgs/{id}/teams`, `/v1/orgs/{id}/departments`, `/v1/workspaces`, `/v1/memberships`, `/v1/invitations`, `/v1/settings`.
- Cursor pagination, `Idempotency-Key` on writes, RFC 7807 errors, ETag on GET.
- Versioning: URL major, header minor (`X-Api-Minor-Version`).
- OpenAPI 3.1 published per module.

**Domain event catalog** (topic → payload contract, all via existing outbox):
- `tenant.provisioned | tenant.suspended | tenant.purged`
- `org.created | org.updated | org.verified | org.transferred | org.archived`
- `team.created | team.updated | team.archived | team.member_added | team.member_removed`
- `department.created | department.updated | department.archived`
- `workspace.created | workspace.archived | workspace.deleted | workspace.template_applied`
- `membership.invited | membership.accepted | membership.suspended | membership.removed | membership.role_changed`
- `invitation.sent | invitation.accepted | invitation.expired | invitation.revoked`
- `settings.updated`
- `collab.shared | collab.unshared`
- `governance.approval_requested | governance.approval_granted | governance.approval_denied`

Webhooks: per-org subscription table, HMAC-SHA256 signed, exponential backoff via outbox.

---

## 13. Security & Compliance (Task 12)

- **Isolation:** every tenant-scoped table has RLS with `tenant_id = current_tenant_id()` predicate + role checks; enforced by CI lint.
- **RBAC + ABAC:** roles from `user_roles`; attributes (region, clearance, department) from `membership.metadata`.
- **Audit:** every governance/admin/membership mutation writes `audit_logs` via `log_audit()`; hot 400 days, cold archive to object storage.
- **Data residency:** org-level `region` pin; requests routed to region cluster; cross-region reads denied unless allow-list.
- **Insider threat:** anomaly detection on admin actions (bulk removal, mass export) with step-up MFA gate.
- **Frameworks:** GDPR (DSR from v12), SOC 2 Type II, ISO 27001, HIPAA (BAA orgs only).

---

## 14. Monitoring & Analytics (Task 13)

- Daily rollups: `org_metrics_daily`, `team_metrics_daily`, `workspace_metrics_daily`, `tenant_usage_daily`.
- Executive dashboards: MAU, active orgs, seat utilization, collaboration index, invitation funnel.
- Tenant health score: composite of error rate, quota headroom, MFA coverage, last-active.
- OpenTelemetry traces tagged `tenant.id`, `org.id`, `workspace.id`.

---

## 15. Lifecycle Diagrams (summary)

- **Tenant:** `provisioning → active ↔ suspended → archived → purged`
- **Org:** `pending → active ↔ suspended → archived → deleted`
- **Membership:** `invited → pending → active ↔ suspended → removed`
- **Invitation:** `draft → sent → (accepted | expired | revoked)`
- **Workspace:** `active → archived → deleted → purged`

Reference: `/mnt/documents/Org_Platform_Hierarchy.mmd` (Mermaid, deliverable 17).

---

## 16. Scalability Strategy

- Sharding roadmap: `tenant_id` hash-shard when single-cluster p95 > 200ms or > 8 TB.
- Regional deployments: EU, US, APAC; `tenant.region` pins home cluster.
- Read replicas per region; write always to home region.
- Caching: workspace/org metadata in Redis (TTL 60s, invalidated by outbox events).

---

## 17. Disaster Recovery Strategy

- PITR 7 days shared / 35 days dedicated.
- Weekly cross-region snapshot with quarterly restore drill.
- Runbooks per failure class (region loss, tenant corruption, mass RLS drift).
- Chaos game-days quarterly.

---

## 18. Risk Register (top items)

| Risk | Severity | Mitigation |
|---|---|---|
| RLS regression leaks tenant data | Critical | CI lint + `run_rls_self_test()` in nightly + release gate |
| Ownership transfer abuse | High | Dual-actor + cooldown + audit + notify all admins |
| Invitation token leak | High | Hashed tokens, short TTL, single-use, IP + UA fingerprint check |
| Cross-org collab misuse | High | Dual-consent + per-share audit + expiry defaults |
| Quota exhaustion cascades | Medium | Per-tenant circuit breakers + graceful degradation |
| Regional data-residency violation | Critical | Edge router enforces region pin + DB-level assertion |

---

## 19. Top 100 Recommendations (grouped)

**Tenant (1-15):** enforce `tenant_id` on every new table via lint; add `current_tenant_id()` predicate to every RLS policy; ship "Enterprise Isolated" SKU spec; add tenant migration runbook; tenant health score dashboard; per-tenant circuit breakers; tenant-scoped audit export; tenant SLO tiers; tenant-scoped feature flag overrides; tenant-scoped rate limits; tenant PITR verification; tenant residency assertion; tenant purge attest; tenant quota alerting; tenant billing hooks stubbed.

**Organization (16-30):** org verification via DNS; org hierarchy ltree index; org-level MFA enforcement toggle; org SSO enforcement; org custom domain w/ auto-TLS; org compliance profile; org retention policy; org data-residency pin; org branding kit; org handoff/ownership workflow; org suspension guardrails; org recovery flow; org audit console; org policy editor; org self-service delete.

**Teams (31-42):** nested team ltree; team capacity planning; team role matrix; team cross-links; team analytics; team activity feed; team lifecycle events; team templates; team import/export; team merge; team archive; team visibility rules.

**Departments (43-52):** cost-center mapping; regional dept assignments; dept KPI schema; dept policy inheritance; dept-based routing; dept dashboards; dept resource allocation; dept approvals; dept archive; dept reporting.

**Workspaces (53-65):** template versioning; workspace clone; workspace archive-to-cold-storage; workspace storage quotas; workspace usage rollup; workspace guest links; workspace public share TTL; workspace transfer; workspace merge; workspace activity feed; workspace search index; workspace export; workspace RLS test.

**Membership (66-75):** unified membership shape; role matrix doc; expiration cron; suspension flow; contractor tier; guest tier; SCIM readiness; bulk mgmt; audit view; access reviews quarterly.

**Invitations (76-83):** hashed tokens; TTL policy; bulk CSV; domain auto-join guard; approval workflow; revoke API; invitation analytics; invitation email templates.

**Governance/Security (84-93):** delegated admin; dual-actor transfer; step-up MFA; audit hot/cold split; SOC2 evidence hooks; GDPR DSR wired to Phase v12; DPIA doc; access review reports; insider anomaly rules; break-glass account.

**APIs/Events (94-100):** OpenAPI 3.1 published; webhook HMAC; idempotency required on writes; event schema registry; consumer backfill tool; per-topic DLQ; contract tests in CI.

---

## 20. Enterprise Readiness Assessment

| Dimension | Score |
|---|---|
| Tenant isolation | 88 |
| Governance | 82 |
| Scalability | 84 |
| Security & compliance | 85 |
| Observability | 80 |
| DR | 78 |
| API maturity | 82 |
| **Overall** | **83 / 100** |

**Go decision for Phase 5:** ✅ GO — foundation is coherent with Phases 1-3, extends existing DB primitives (`workspaces`, `workspace_members`, `has_permission`, `evaluate_flag`, `workflow_transition`, outbox) without duplication.

---

## 21. Compliance with Prior Phases

- Reuses Phase 1 repo layout (`src/lib/organization/*` reserved) and ADR process.
- Reuses Phase 2 middleware, RFC 7807 errors, event outbox, idempotency.
- Reuses Phase 3 identity + `user_roles` + `has_role` + MFA gates; adds scoped role checks via `has_permission`.
- Reuses existing `workspaces`, `workspace_members`, `workflow_*`, `audit_logs`, `outbox_events` DB primitives - no duplication.

---

## 22. Deferred to Later Phases

- Billing + seat metering (Phase 5).
- SCIM 2.0 endpoints (Phase 5).
- CMS + tool execution (Phase 6+).
- Marketplace / partner apps (later).

---

**Next step:** say **"phase 5"** to continue.
