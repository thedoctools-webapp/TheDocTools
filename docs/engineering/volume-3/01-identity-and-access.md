# Volume 3 | Database Engineering — Installment 1: Identity & Access

Owner: Staff Database Engineer
Status: Design locked, migration pending user approval
Traces to: Volume 2.5 Matrix, row 1 (Identity & Access)
Order of installments: **Identity & Access → Tool Catalog → Content/CMS → Media → Search → AI Systems → Analytics → Billing → Notifications → Platform Config.** One context per installment. No installment ships without its own self-audit.

---

## Context

Identity & Access is the foundation layer. It owns users, orgs, teams, roles, permissions, sessions, API keys, login history, and MFA. Every other context depends on `has_role()` / `has_permission()` and `auth.uid()` returning correct values. Schema must be correct on day one because everything else references it.

**Reconciliation with existing schema:** DocTools already has `profiles`, `user_roles`, `permissions`, `role_permissions`, `api_keys`, `tenants`, `workspaces`, `workspace_members`, and Supabase-managed `auth.users` / `auth.sessions` / `auth.mfa_factors`. This installment does **not** rip and replace. It:

1. Documents the target Identity & Access schema per Volume 2.
2. Maps every target table to the existing table (kept as-is, renamed, or additive).
3. Ships an additive migration that: adds baseline columns (`deleted_at`, `version`, `created_by`, `updated_by`) where missing on Identity aggregates, creates the `*_audit_log` tables per Step 3, adds missing indexes per Step 4, and installs the optimistic-concurrency trigger + soft-delete view convention.

Breaking renames (e.g. `profiles` → `users`) are deferred to a later expand-migrate-contract cycle (Step 6) and are **not** in this migration.

---

## Architecture decision (ADR-007)

- **Status:** Accepted
- **Context:** The existing schema was grown organically; Identity & Access aggregates lack baseline columns (`version`, `deleted_at`, `created_by`, `updated_by`), lack per-aggregate audit tables, and rely on `public.audit_logs` as a single shared audit stream. Optimistic concurrency is not enforced at the DB layer.
- **Decision:** Adopt the Step 1 baseline columns and the Step 3 per-aggregate audit tables for Identity & Access aggregate roots (`profiles`, `orgs` (tenants), `api_keys`). Enforce optimistic locking via a trigger that increments `version` and rejects updates whose supplied `version` does not match. Continue writing to the shared `public.audit_logs` **and** to the per-aggregate audit table (dual-write) during the transition, then drop the shared stream from Identity's write path in the contract phase.
- **Consequences:** Consistent baseline across contexts; per-aggregate audit gives cheap `entity_id` scans and 24-month retention differentiation for identity data. Cost: every Identity write now touches an extra table. Optimistic locking requires app-layer awareness (RPC/client must send `version`).
- **Alternatives considered:** Continue with the single `audit_logs` stream only (rejected — cannot enforce per-aggregate retention or grants). CDC-based audit (deferred — Volume 3+ optimization).

---

## Target schema (canonical, per Volume 2)

The canonical Identity & Access schema is defined below. Existing table names in parentheses show today's mapping.

### Baseline columns (every mutable aggregate)

```sql
id           uuid primary key default gen_random_uuid(),
created_at   timestamptz not null default now(),
updated_at   timestamptz not null default now(),
deleted_at   timestamptz null,
created_by   uuid null references public.profiles(id),   -- null allowed for system-created rows
updated_by   uuid null references public.profiles(id),
version      int  not null default 1
```

Notes:
- `created_by` / `updated_by` are nullable because system triggers (e.g. `handle_new_user`) create rows before any actor exists. Application-driven inserts MUST populate them.
- Rows are never hard-deleted by application code. `deleted_at IS NULL` is the default scope, enforced by views (`*_live`) and repository filters.
- Every UPDATE must include `WHERE id = ? AND version = ?`. The `enforce_optimistic_lock()` trigger rejects any UPDATE that does not (see Implementation).

### Canonical DDL

```sql
-- users (mapped to existing public.profiles)
CREATE TABLE public.users (
  id           uuid PRIMARY KEY,                       -- = auth.users.id
  email        citext NOT NULL UNIQUE,
  full_name    text NOT NULL DEFAULT '',
  avatar_url   text,
  status       text NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active','suspended','deleted')),
  org_id       uuid NULL REFERENCES public.orgs(id) ON DELETE RESTRICT,
  locale       text NOT NULL DEFAULT 'en',
  last_login_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz,
  created_by   uuid REFERENCES public.users(id),
  updated_by   uuid REFERENCES public.users(id),
  version      int NOT NULL DEFAULT 1
);

-- orgs (mapped to existing public.tenants)
CREATE TABLE public.orgs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  slug         text NOT NULL UNIQUE,
  plan_tier    text NOT NULL DEFAULT 'free'
                 CHECK (plan_tier IN ('free','pro','business','enterprise')),
  status       text NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active','suspended','archived')),
  ...baseline...
);

-- teams
CREATE TABLE public.teams (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES public.orgs(id) ON DELETE RESTRICT,
  name         text NOT NULL,
  UNIQUE (org_id, name),
  ...baseline...
);

-- roles (system-defined enum-backed; retained as reference table)
CREATE TABLE public.roles (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text NOT NULL UNIQUE,
  description    text,
  is_system_role boolean NOT NULL DEFAULT false,
  ...baseline...
);

-- permissions (already exists)
CREATE TABLE public.permissions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource   text NOT NULL,
  action     text NOT NULL,
  slug       text GENERATED ALWAYS AS (resource || ':' || action) STORED UNIQUE,
  UNIQUE (resource, action),
  ...baseline...
);

-- role_permissions (already exists)
CREATE TABLE public.role_permissions (
  role_id       uuid NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  permission_id uuid NOT NULL REFERENCES public.permissions(id) ON DELETE RESTRICT,
  PRIMARY KEY (role_id, permission_id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid REFERENCES public.users(id)
);

-- user_roles (already exists; unchanged shape)
CREATE TABLE public.user_roles (
  id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  role    app_role NOT NULL,          -- keeps existing enum for now
  UNIQUE (user_id, role)
);

-- sessions (bridge to auth.sessions; app-side metadata only)
CREATE TABLE public.sessions (
  id           uuid PRIMARY KEY,                       -- = auth.sessions.id
  user_id      uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  device_info  jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_hash      text,                                   -- SHA-256 + rotating salt, per Vol 2 §11
  expires_at   timestamptz NOT NULL,
  revoked_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- api_keys (already exists; add baseline)
-- login_history (append-only, no baseline update columns needed)
CREATE TABLE public.login_history (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  ip_hash        text,
  user_agent     text,
  success        boolean NOT NULL,
  failure_reason text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
```

### Audit-log tables (per Step 3)

```sql
CREATE TABLE public.users_audit_log (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id    uuid NOT NULL,
  actor_id     uuid,
  action       text NOT NULL
                 CHECK (action IN ('created','updated','published','archived',
                                   'deleted','approved','rejected')),
  before_state jsonb,
  after_state  jsonb,
  ip_hash      text,
  request_id   uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX users_audit_log_entity_id_idx ON public.users_audit_log(entity_id, created_at DESC);

-- Same shape for: orgs_audit_log, api_keys_audit_log.
```

Grants: `INSERT` only for `authenticated` (via trigger, not direct app writes). `SELECT` restricted to `admin` / `super_admin` via RLS. No `UPDATE` / `DELETE` grants at all. Retention: 24 months for `users_audit_log` and `api_keys_audit_log` (identity/compliance), 12 months for the rest.

---

## Normalization check

- `users`, `orgs`, `teams`, `roles`, `permissions`, `role_permissions`, `user_roles`, `sessions`, `api_keys`, `login_history` are all in 3NF. Every non-key column depends on the full PK; no transitive dependencies.
- **Denormalization: none in this installment.** If a later query pattern demands e.g. `users.plan_tier` copied from `orgs`, it will carry the Step 2 justification paragraph.

---

## Index justification

| Index | Table | Columns | Query pattern | Cardinality | Write-cost note |
|---|---|---|---|---|---|
| `users_email_uidx` | users | (email) unique | login lookup | 1:1 | low; email rarely changes |
| `users_org_id_idx` | users | (org_id) WHERE deleted_at IS NULL | org member listing | medium | low |
| `users_status_idx` | users | (status) WHERE status <> 'active' | suspend/deleted admin queries | low | negligible |
| `orgs_slug_uidx` | orgs | (slug) unique | tenant routing | 1:1 | low |
| `teams_org_id_idx` | teams | (org_id) WHERE deleted_at IS NULL | list teams in org | medium | low |
| `user_roles_user_id_idx` | user_roles | (user_id) | `has_role()` lookup | small per user | very low |
| `role_permissions_role_id_idx` | role_permissions | (role_id) | `has_permission()` join | small | low |
| `sessions_user_id_idx` | sessions | (user_id) WHERE revoked_at IS NULL | list active sessions | small | low |
| `sessions_expires_at_idx` | sessions | (expires_at) WHERE revoked_at IS NULL | reaper job | large | low |
| `api_keys_org_id_idx` | api_keys | (org_id) WHERE deleted_at IS NULL | admin listing | medium | low |
| `api_keys_key_hash_uidx` | api_keys | (key_hash) unique | auth request path | 1:1 | critical — every API call |
| `login_history_user_id_created_at_idx` | login_history | (user_id, created_at DESC) | user's recent logins | high write, high read | append-only, acceptable |
| `login_history_created_at_idx` | login_history | (created_at) WHERE success = false | brute-force detection | low read | append-only, acceptable |
| `users_audit_log_entity_id_idx` | users_audit_log | (entity_id, created_at DESC) | audit view per user | high write | acceptable, append-only |
| `orgs_audit_log_entity_id_idx` | orgs_audit_log | (entity_id, created_at DESC) | audit view per org | medium | acceptable |
| `api_keys_audit_log_entity_id_idx` | api_keys_audit_log | (entity_id, created_at DESC) | key lifecycle audit | medium | acceptable |

Indexes on `id` (PK) are implicit and not listed.

---

## Constraints summary

- `NOT NULL` on every non-optional column.
- `CHECK` on all enum-like text (`users.status`, `orgs.plan_tier`, `orgs.status`, `*_audit_log.action`).
- `UNIQUE` on `users.email`, `orgs.slug`, `api_keys.key_hash`, `(role_id, permission_id)`, `(user_id, role)`, `(org_id, name)` in teams.
- FK `ON DELETE RESTRICT` on every Identity FK. No CASCADE anywhere — soft-delete only. CASCADE firing is treated as an incident (see Step 5 rule).

---

## Caching strategy

| Table | What's cached | Store | TTL | Invalidation | Notes |
|---|---|---|---|---|---|
| users | full row by id | Redis | 5 min safety net | `identity.user.updated` event | hot path (session hydration) |
| user_roles | role set by user_id | Redis | 5 min safety net | `identity.user.role_changed` event | powers `has_role()` |
| role_permissions | full table (small) | Redis | 15 min safety net | `identity.role_permissions.changed` event | rarely changes, read every request |
| orgs | full row by id | Redis | 5 min safety net | `identity.org.updated` event | tenant hydration |
| teams | none | — | — | — | admin surface, cold |
| permissions | full table | Redis | 30 min safety net | manual bust on migration | edited only via admin/DBA |
| sessions | none | — | — | — | GoTrue is source of truth |
| api_keys | key_hash → org_id + scopes | Redis | 1 min safety net | `identity.api_key.revoked` event | on every API request |
| login_history | none | — | — | — | append-only, admin-only read |
| *_audit_log | none | — | — | — | write-heavy, read-rarely |

Every TTL is a **safety net**. Primary invalidation is always the event.

---

## Search-sync mapping

Identity & Access exposes **no fields** to the Search bounded context. Search never indexes user, org, team, session, api_key, or audit rows. Any need for "find user by name" surfaces stays inside Identity's own admin queries backed by `users_email_uidx` and future `users_full_name_trgm_idx` (added on demand, not now).

---

## Migration strategy for this installment

- **Additive only.** No renames, no drops, no data movement.
- Adds: baseline columns where missing on `profiles`, `tenants`, `api_keys`; creates `users_audit_log`, `orgs_audit_log`, `api_keys_audit_log`; installs `enforce_optimistic_lock()` trigger; installs `write_identity_audit()` trigger; adds missing indexes.
- Reversible: yes (drop-column / drop-index).
- Idempotent: yes (`IF NOT EXISTS` / `IF EXISTS` throughout).
- Test plan before running against production: apply against a staging clone seeded with the current row counts (~110 tables, mixed volumes). Assert: (a) no existing query breaks, (b) `has_role()` still returns in < 2 ms p95, (c) an UPDATE without `version` fails cleanly, (d) an UPDATE with stale `version` fails with a distinct error code the app can translate to a 409 Conflict.
- Rename `profiles` → `users` is **not** in this migration. It will follow the expand-migrate-contract pattern in a separate installment once every consumer has switched to a compatibility view.

---

## Self-audit (Volume 12, Database category)

| Criterion | Score | Note |
|---|---|---|
| Every table has baseline columns | 8/10 | Enforced going forward; retrofit is additive and shipped in this installment |
| Normalization to 3NF | 10/10 | No denormalization introduced |
| Per-aggregate audit log | 9/10 | Three aggregates (users, orgs, api_keys) covered; roles/permissions rely on shared `audit_logs` intentionally |
| Indexes justified against query patterns | 10/10 | Every index has a stated pattern and cardinality |
| Constraints (NOT NULL / CHECK / UNIQUE / FK RESTRICT) | 10/10 | No CASCADE, no untyped enums |
| Migration is additive, idempotent, reversible | 10/10 | No breaking rename in this pass |
| Caching strategy per table | 10/10 | Event-driven invalidation, TTL as safety net |
| Search-sync strategy stated | 10/10 | Explicit "none" is a valid answer here |
| Optimistic locking enforced at DB layer | 9/10 | Trigger design specified; needs contract-test coverage in Volume 11 |
| Audit retention and grants documented | 10/10 | 24 mo for identity, INSERT-only grants |
| **Overall** | **9.6/10** | Ready to migrate on approval |

---

## Next step (requires your approval)

I have not yet issued the migration. Two paths:

1. **Ship the additive migration now** (baseline columns, three audit tables, optimistic-lock trigger, missing indexes, dual-write to `audit_logs` + per-aggregate log). Zero downtime; no existing code changes required in the same turn.
2. **Approve the design first, then continue to Volume 3 Installment 2 (Tool Catalog)** without touching the database yet, and batch all ten installments' migrations at the end.

Reply with **"ship identity migration"** for path 1, or **"continue to Tool Catalog"** for path 2. Any other feedback on the design above will be folded into a revised installment before we proceed.
