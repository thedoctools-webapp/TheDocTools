# 00n | Module Architecture

> Sibling to 00-00m. Pure architecture. No SQL migrations, no React, no service code.
> Cross-references: [00 README](./README.md), [00c Modules](./00c-modules.md), [00f REST API](./00f-rest-api.md), [00g Validation](./00g-validation-architecture.md), [00h Exception Handling](./00h-exception-handling.md), [00i Logging](./00i-logging-architecture.md), [00j Queue & Jobs](./00j-queue-background-jobs.md), [00k Statistics Engine](./00k-statistics-engine.md), [00l Activity Timeline](./00l-activity-timeline.md), [00m System Health](./00m-system-health-dashboard.md).

---

## 1. Module Overview

A **module** is a self-contained, versioned, permission-scoped, independently-deployable unit of business capability that plugs into the platform through a stable contract. It owns its routes, services, data, permissions, events, migrations, tests, and docs.

- **Business value**: features can be shipped, priced, gated, and sold independently (foundation for Marketplace, Billing, White-Label).
- **Technical value**: bounded contexts keep the codebase comprehensible at 100+ features; teams own vertical slices.
- **Why modular**: the platform is a modular monolith today (fastest path) with a clean extraction seam to microservices tomorrow.
- **Module lifecycle**: created → registered → configured → installed → activated → executing → updated → disabled → uninstalled (see §4).
- **Module responsibilities**: own its domain, expose stable APIs, emit events, register nav/permissions, run its migrations, provide docs and tests.
- **Module boundaries**: modules communicate **only** via public service contracts and events | never by direct table access to another module's schema.

This document generalizes the module conventions summarized in [00c Modules](./00c-modules.md) into a full platform contract.

---

## 2. Overall Platform Architecture

```
[Frontend Shell (Lovable/React)]
   Navigation Registry | Route Registry | Widget Registry | Permission Guard
        │
        ▼
[Module Runtime]
   Loader → Registrar → Configurator → Activator → Router → Guard → Handler
        │
        ▼
[Shared Platform Services]
   Auth | RBAC | Validation (00g) | Errors (00h) | Logging (00i)
   Queues (00j) | Stats (00k) | Activity (00l) | Health (00m)
   Notifications | Settings | Storage | REST API (00f)
        │
        ▼
[PostgreSQL / Supabase]
   Per-module schema namespace (logical) | Shared RBAC | Storage buckets
        │
        ▼
[Future] Event Bus | Plugin Sandbox | Billing | Marketplace | Workflow
```

Every module reaches the platform through **injected shared services** and reaches other modules **only through their public contracts + events**. No cross-module SQL joins across bounded contexts without an explicit read-model contract.

---

## 3. Module Types

| Type              | Removable? | Examples                                              | Notes                                             |
| ----------------- | ---------- | ----------------------------------------------------- | ------------------------------------------------- |
| Core              | No         | Auth, Users, RBAC, Settings, REST API, Health         | Load first, own the runtime, cannot be disabled   |
| Business          | Yes        | CMS, Categories, Tags, Teams, Notifications           | First-party product features                      |
| Content           | Yes        | Pages, Posts, Media Library, File Manager             | Domain = user-authored content                    |
| System            | No         | Activity Logs, Audit Logs, Analytics, Administration  | Cross-cutting, always-on                          |
| Developer         | Optional   | API Keys, Webhooks, Docs, Sandbox                     | Ships with the platform, may be toggled per tier  |
| Integration       | Optional   | Slack, Email providers, S3-compatible storage         | Adapter modules to third parties                  |
| Marketplace (fut.)| Yes        | Community-published modules                           | Sandboxed, reviewed, versioned                    |
| AI (fut.)         | Yes        | AI assistants, summarizers                            | Uses Lovable AI Gateway; billed per usage         |
| Custom            | Yes        | Tenant-specific modules                               | Private, tenant-scoped install                    |
| Third-party       | Yes        | Vendor-authored connectors                            | Same manifest contract as Marketplace             |

Type is a **manifest field**; the runtime enforces removability, load order, and sandboxing per type.

---

## 4. Module Lifecycle

| Phase          | Trigger                              | Effect                                                            |
| -------------- | ------------------------------------ | ----------------------------------------------------------------- |
| Creation       | Scaffold via CLI/template            | Folder + manifest + minimal service                               |
| Registration   | Import into `modules/index.ts`       | Runtime discovers manifest                                        |
| Configuration  | Admin edits settings                 | Config persisted, validated by Zod                                |
| Installation   | First activation on a tenant         | Migrations run, permissions seeded, defaults inserted             |
| Activation     | Admin toggle / plan grant            | Routes + nav + guards mounted                                     |
| Initialization | Boot / activation                    | Bootstrap hook runs (idempotent)                                  |
| Execution      | Handling requests / jobs / events    | Normal operation                                                  |
| Update         | Config change                        | Reload config; no restart required                                |
| Version Upgrade| New manifest version                 | Forward migrations, compatibility check, blue/green swap          |
| Disable        | Admin toggle / plan revoke           | Routes/nav unmount, jobs paused, data retained                    |
| Archive        | Retention policy                     | Read-only mode; scheduled uninstall                               |
| Uninstall      | Admin action                         | Reverse migrations (soft), permissions retired, cache cleared     |
| Deletion       | Grace period expires                 | Hard drop of module-owned tables (guarded, audited)               |
| Recovery       | Undo within grace window             | Restore from archive snapshot                                     |

Every transition emits a lifecycle event (`module.<name>.<phase>`) into [00l Activity Timeline](./00l-activity-timeline.md) and is audited (00i).

---

## 5. Module Structure

```
src/modules/<module>/
├── manifest.ts            # §6 manifest, single source of truth
├── config/                # Runtime config schema (Zod) + defaults
├── routes/                # HTTP route definitions (declarative)
├── controllers/           # Thin HTTP adapters, no business logic
├── services/              # Domain services (pure, testable)
├── repositories/          # Data access; the only layer that touches DB
├── validators/            # Zod schemas (DTOs, entities, config)
├── policies/              # Authorization predicates (RBAC helpers)
├── permissions/           # Permission slugs + seeder
├── database/
│   ├── migrations/        # Forward-only SQL migrations (module-owned)
│   └── seeders/           # Idempotent seed data
├── events/                # Event contracts emitted by this module
├── listeners/             # Handlers for events from other modules
├── jobs/                  # Background jobs (00j)
├── notifications/         # Templates + channel mappings
├── hooks/                 # Lifecycle hooks (install, activate, uninstall)
├── middleware/            # Module-scoped HTTP middleware
├── api/                   # Public service contract (types + interfaces)
├── tests/                 # Unit + integration + contract tests
├── documentation/         # docs.md, changelog.md, upgrade notes
├── assets/                # Icons, illustrations, i18n bundles
└── shared/                # Module-internal utilities (not exported)
```

The `api/` folder is the **only** import surface other modules may consume. Everything else is internal. A lint rule enforces this boundary.

---

## 6. Module Manifest

Machine-readable, versioned, validated by Zod at load time.

| Field           | Purpose                                                                 |
| --------------- | ----------------------------------------------------------------------- |
| `name`          | Human-readable display name                                             |
| `id`            | Unique slug (`kebab-case`), immutable                                   |
| `version`       | SemVer                                                                  |
| `description`   | One-line summary                                                        |
| `type`          | One of §3                                                                |
| `author`        | Team or vendor                                                          |
| `license`       | SPDX identifier                                                         |
| `dependencies`  | `{ moduleId: semverRange }`                                             |
| `peer`          | Optional dependencies                                                   |
| `permissions`   | Permission slugs contributed                                            |
| `navigation`    | Sidebar + menu entries with icon, order, RBAC gate                      |
| `routes`        | Declarative HTTP route list                                             |
| `db_version`    | Latest migration version applied                                        |
| `assets`        | Static asset paths                                                      |
| `config_schema` | Zod schema reference for admin-configurable settings                    |
| `status`        | `active` \| `disabled` \| `archived`                                    |
| `compatibility` | Min platform version, max platform version                              |
| `feature_flags` | Flags owned by this module                                              |
| `capabilities`  | Declared capabilities (`emits_events`, `exposes_api`, `has_jobs`, ...)  |
| `resources`     | Resource types owned (used by [00l](./00l-activity-timeline.md) scopes) |
| `sandbox`       | (Marketplace/Plugin) sandbox policy: cpu, mem, egress                   |

Manifest is the **contract**. A module without a valid manifest cannot load.

---

## 7. Module Registration System

- **Discovered** at build time via a generated `modules/registry.ts` (no dynamic file-system scan in production).
- **Registered** through a pure `defineModule(manifest, factory)` function; factories receive injected shared services.
- **Loaded** in topological order derived from `dependencies`.
- **Initialized** via `hooks.onInit()`; idempotent, must tolerate re-run.
- **Validated** against manifest schema, permission uniqueness, route conflicts, nav ordering.
- **Bootstrapped** by mounting routes, nav, guards, jobs, listeners.
- **Disabled** by unmounting all of the above; data preserved; feature flag flipped.
- **Removed** by running `hooks.onUninstall()` and reverse migrations (soft first).
- **Updated** by hot-swap of config; version upgrades require the update pipeline (§4).

A **module registry table** (`platform.modules`) records installed modules, versions, statuses, and last transitions per tenant.

---

## 8. Dependency Management

- **Declared** only in the manifest; imports across modules that bypass declared deps fail lint + build.
- **Resolution** is topological; cycles fail the boot with a precise error listing the cycle.
- **Version compatibility** uses SemVer ranges; strict caret by default.
- **Conflict resolution**: highest version wins for shared deps; incompatible ranges block install and require operator intervention.
- **Optional dependencies** (`peer`) enable graceful degradation | e.g., CMS integrates with Media Library if present.
- **Shared services** (Auth, RBAC, Logging, ...) are injected, never imported directly, so dependencies stay explicit and mockable.
- **Circular prevention**: architecture rule | modules may depend on **core** and **system** modules but not on peers; peer collaboration happens through **events**.

---

## 9. Module Configuration

Each module ships a `config_schema` (Zod). Runtime config is stored per-tenant in `platform.module_configs`.

Categories:

- **General**: display name, icon, color.
- **Permissions**: default role bindings for the module's slugs.
- **Feature Flags**: per-tenant on/off + percentage rollout.
- **Navigation**: visibility, order, parent, badge.
- **Visibility**: hide from menu / dashboard / global search.
- **Routes**: per-route enable/disable.
- **Caching**: TTLs per read model.
- **Logging**: level per module.
- **Localization**: default locale, allowed locales.
- **Branding**: logo, primary color, dark-mode variant (white-label).

Config changes are validated (00g), audited (00i), and emitted as `module.<id>.config.updated` events (00l).

---

## 10. Navigation Integration

- Modules declare nav entries in the manifest; runtime merges into a single **NavigationRegistry**.
- Entries carry `permission`, `order`, `parent`, `icon`, `badge`, `visibleWhen`.
- Sidebar, top menu, quick actions, dashboard widgets, and global search all consume the same registry (single source of truth).
- Breadcrumbs are derived from the active route + registry path.
- Dashboard widgets follow the widget contract from [00m §7](./00m-system-health-dashboard.md).
- Global search plugins expose `searchProviders` returning result items with route + preview.

---

## 11. Routing Architecture

- **Declarative routes** in the manifest: `{ method, path, handler, auth, permissions, version, rateLimit }`.
- **REST routes** mounted under `/api/v<major>/<module-id>/...` (see [00f](./00f-rest-api.md)).
- **Protected/public** determined by `auth` flag; public routes still pass rate limiting and Zod validation.
- **Nested routes** allowed within the module's namespace only.
- **Versioned APIs**: major version in URL, minor in response header; deprecations announced one major ahead.
- **Registration** rejects path collisions across modules.
- **Dynamic routing** (e.g., CMS slugs) uses parameterized routes with strict validators, never regex catch-alls.

---

## 12. Database Integration

- **Module migrations** are forward-only, module-namespaced (`m_<module>_<n>_<desc>.sql`), and applied in dependency order.
- **Database isolation** is **logical**: each module owns a table prefix (`cms_*`, `media_*`) and never `SELECT`s from another module's tables.
- **Shared tables** (users, roles, tenants) are exposed via core services, not raw joins.
- **Indexes** are the module's responsibility; every query in a repository must have a covering index or a documented justification.
- **Relationships** across modules use foreign keys **only** to core tables; cross-module references use IDs + read-model contracts.
- **Soft deletes** via `deleted_at` where user-recoverable; hard deletes reserved for GDPR/erasure.
- **Auditing**: every mutating repository call emits an activity event (00l) and, when sensitive, an audit event.
- **Schema versioning**: `db_version` in the manifest must match the highest applied migration; boot fails on mismatch.

Every `CREATE TABLE public.*` migration follows the platform's four-step GRANT+RLS pattern (see project rules).

---

## 13. Permissions & Security

- **RBAC integration** via `has_role()` / `has_permission()` (existing platform functions).
- **Permission inheritance**: role → permission slug; module-level → action-level → data-level.
- **Module-level**: `module.<id>.access`.
- **Action**: `<module>.<resource>.<verb>` (e.g., `cms.post.publish`).
- **Data**: row-level via RLS + policy predicates in `policies/`.
- **Ownership rules**: `owner_id` on resources; owner + admin + explicit grant paths.
- **Security policies** enforced at three layers: HTTP guard, service policy check, DB RLS (defense in depth).
- **OWASP**: input validation (00g), output encoding, safe deserialization, dependency SCA, secrets in vault, rate limits (00f), audit trails (00i, 00l), least-privilege DB roles.
- **Marketplace/Plugin sandbox** (future): manifest declares required capabilities; runtime enforces via a capability broker.

---

## 14. Event Architecture

- **Standard verbs**: `created`, `updated`, `deleted`, `published`, `unpublished`, `archived`, `restored`, `imported`, `exported`, `enabled`, `disabled`.
- **Naming**: `<module>.<resource>.<verb>` matching the [00l](./00l-activity-timeline.md) registry.
- **Emission** via the transactional outbox (00j) so events are never lost.
- **Consumption** through `listeners/`; handlers are idempotent and keyed by `event_id`.
- **Contracts** live under `events/`, versioned, with Zod schemas.
- **Workflow events (future)** are simply additional listeners; no module change required.

---

## 15. Module APIs

- **REST APIs** follow [00f](./00f-rest-api.md): pagination (keyset), filtering grammar, sorting, search, bulk operations, idempotency keys on writes.
- **Internal APIs** exposed via `api/` (typed service contracts). Consumers depend on interfaces, not implementations.
- **Service contracts** documented with input/output Zod schemas.
- **Versioning**: SemVer at the module level; breaking changes require a major bump + migration guide.
- **Pagination**: cursor-based, capped `limit`.
- **Filtering/sorting/search**: whitelisted fields, server-side sanitization.
- **Bulk operations**: async via [00j](./00j-queue-background-jobs.md) with progress endpoints.

---

## 16. Validation

- **Configuration** validated at boot and on change; invalid config prevents activation.
- **Requests** validated by Zod DTOs (00g) at the controller boundary.
- **Data integrity** enforced at DB (constraints, triggers) and at service (business invariants).
- **Relationships** validated cross-module via service calls, never direct FK to non-core tables.
- **Dependencies** validated at load: presence, semver, cycle-free.
- **Business rules** codified in domain services with unit tests.
- **Module compatibility** validated against platform version range in the manifest.

---

## 17. Performance

- **Caching** per-module: request-scope → in-memory LRU → Redis (future); keys namespaced by module id.
- **Lazy loading**: admin UIs code-split per module; server-side handlers imported on first hit.
- **Code splitting** aligned with module boundaries (natural chunks).
- **Module isolation** avoids noisy-neighbor: per-module concurrency caps for jobs (00j).
- **Database optimization**: covering indexes, keyset pagination, partition where scale demands.
- **Background processing** for anything > 200ms user-perceived work.
- **Resource optimization**: bounded payload sizes, streaming for exports, compression.

---

## 18. Monitoring

Every module exposes to [00m](./00m-system-health-dashboard.md):

- Health probe (`/health/modules/<id>`).
- Error rate, request rate, latency p50/p95/p99 per route.
- Job success/failure/lag (00j).
- Storage bytes owned.
- DB query count and slow-query offenders.
- Config change events.
- Feature-flag exposure counts.

Modules that fail their probe are auto-marked `degraded` and surfaced on the dashboard.

---

## 19. Logging & Auditing

- **Activity logging** via [00l](./00l-activity-timeline.md) with the module's `resource_type` and `action`.
- **Audit logging** for sensitive actions (permission grants, config changes, exports) with hash-chained rows.
- **Error logging** through [00h](./00h-exception-handling.md) with `module_id` tag.
- **Security logging** for permission denials, brute force, suspicious payloads.
- **Configuration changes** always audited with before/after diff (secrets redacted).
- **Module lifecycle logging** for every §4 phase.

`correlation_id` propagates across HTTP → jobs → events → logs so a single request can be traced through every module it touched.

---

## 20. Testing Strategy

- **Unit**: services + policies + validators (fastest feedback).
- **Integration**: controller → service → repository → DB against test schema.
- **API contract tests**: manifest routes match OpenAPI spec; response shapes locked by snapshots.
- **Permission tests**: role × action matrix per module.
- **Migration tests**: forward + rollback (soft) against a seeded fixture.
- **Performance tests**: query budget per endpoint.
- **Security tests**: authz bypass, RLS bypass, injection, IDOR.
- **Regression tests**: seed of representative tenant scenarios.

Coverage floor (per module): 80% lines, 90% for policies + validators.

---

## 21. Scalability

- **Hundreds of modules**: load-time discovery is O(n); registry is tree-shaken; no module import unless active.
- **Thousands of admins**: RBAC checks cached per-request; nav registry cached per-role.
- **Millions of users**: per-tenant partitioning at scale; read replicas.
- **Plugin ecosystem / Marketplace**: sandboxed, capability-brokered, resource-quota-enforced.
- **Enterprise customers**: per-tenant module bundles + per-tenant SLOs (00m).
- **White-label**: theming via branding config; per-tenant nav overrides.
- **Microservices migration**: any module can be extracted because it already owns its data, contracts, and events | the seam is the `api/` folder.

---

## 22. Common Anti-Patterns

| Anti-pattern              | Mitigation                                                        |
| ------------------------- | ----------------------------------------------------------------- |
| Tight coupling            | Import boundary lint; only `api/` is public                       |
| Shared business logic     | Extract to a shared *domain* library, never cross-module imports  |
| Hardcoded permissions     | All slugs in manifest; seeded via permission seeder               |
| Duplicate modules         | Registry enforces unique `id`                                     |
| Poor dependency mgmt      | Manifest is the only truth; cycles fail boot                      |
| Large modules             | Split when > ~15 route files or > ~30 services; enforce in review |
| Hidden dependencies       | Ban dynamic imports of other modules; static deps only            |
| No versioning             | SemVer required; CI blocks merge without changelog + version bump |
| Direct cross-module SQL   | Repository lint: table prefix must match module id                |
| Silent config drift       | Config diffs audited; drift detector runs nightly                 |
| Event storms              | Backpressure + dedupe in outbox; per-listener concurrency caps    |

---

## 23. Enterprise Best Practices

- **Architecture**: modular monolith today, extraction-ready tomorrow; contracts over convenience.
- **Maintainability**: manifest is the contract; boundaries enforced by lint + tests, not culture.
- **Security**: RBAC + RLS + policy + audit — every layer, every module, every time.
- **Performance**: cache namespaced, jobs isolated, queries indexed, payloads bounded.
- **Scalability**: partition + downsample + archive from day one.
- **Developer Experience**: `pnpm gen:module` scaffolds a compliant module in seconds.
- **Operational Excellence**: per-module health, per-module SLOs, per-module runbooks.
- **Governance**: module review board; SemVer + changelog required; deprecation policy of one major cycle.

---

## 24. Implementation Roadmap

| Phase | Objectives                              | Deliverables                                                     | Depends on | Priority | Complexity | Validation                                       |
| ----- | --------------------------------------- | ---------------------------------------------------------------- | ---------- | -------- | ---------- | ------------------------------------------------ |
| 1     | Foundations                             | Manifest schema, registry, boundary lint, scaffold CLI           | 00c        | P0       | S          | Sample module scaffolds, boots, lints            |
| 2     | Runtime                                 | Loader, dependency resolver, route/nav/perm registries           | Phase 1    | P0       | M          | Two modules load in topo order                   |
| 3     | Core modules migration                  | Convert Auth, Users, RBAC, Settings to module contract           | Phase 2    | P0       | L          | All existing routes served through registry      |
| 4     | Business modules migration              | CMS, Categories, Tags, Media, Teams, Notifications               | Phase 3    | P0       | L          | Feature parity; no cross-module raw SQL          |
| 5     | Lifecycle + config                      | Install/activate/disable/uninstall + per-tenant config store     | Phase 3    | P1       | M          | Toggling module hides nav + routes end-to-end    |
| 6     | Events + listeners                      | Outbox, contracts, listener runtime                              | 00j, 00l   | P1       | M          | Cross-module event delivered exactly-once        |
| 7     | Health + monitoring per module          | Per-module probes, metrics, dashboard widgets                    | 00m        | P1       | M          | Failing module marked degraded                   |
| 8     | Versioning + upgrade pipeline           | SemVer, changelog gate, blue/green upgrade                       | Phase 5    | P2       | M          | Upgrade + rollback executed on staging           |
| 9     | Marketplace foundations                 | Capability broker, sandbox contract, review workflow             | Phase 8    | P2       | L          | Third-party module installs and runs sandboxed   |
| 10    | Multi-tenant + white-label              | Per-tenant module bundles, branding, nav overrides               | Phase 5    | P3       | L          | Pilot tenant runs a distinct module bundle       |
| 11    | Extraction readiness                    | Module → service extraction playbook; first pilot extraction     | Phase 6    | P3       | L          | One module runs as a separate process behind API |

---

## 25. Future Readiness

- **Plugin Marketplace**: same manifest contract + sandbox + review + billing hooks.
- **Billing Module**: consumes plan/entitlement events; gates module activation by plan.
- **Subscription Module**: exposes entitlement API used by every module's guard.
- **Workflow Engine**: subscribes to any `<module>.<resource>.<verb>` event; emits its own.
- **Form Builder / Page Builder**: modules that dynamically declare routes and nav via the same registries.
- **Automation Engine**: rules over events; no bespoke integration per module.
- **AI Modules**: Lovable AI Gateway consumers; usage metered via Billing; sandboxed like Marketplace modules.
- **Event-Driven Architecture**: outbox → in-proc bus today → Kafka tomorrow, no module change.
- **Microservices**: `api/` becomes the network boundary; module extractable one at a time.
- **Kubernetes**: each extracted module ships as a deployment with its own HPA + PDB.
- **Multi-region**: modules declare data-locality requirements; router pins tenant traffic accordingly.
- **Enterprise Customers**: per-tenant module bundles, per-tenant SLOs, contractual reporting.

---

*End of 00n | Module Architecture.*
