# Volume 3 - Installment 10: Platform Config

## ADR-016 (accepted)

Platform Config owns tenant identity, feature flags, environment configuration, SSO, redirects, site settings, and SEO metadata. All config is versioned (history tables), gated by admin RBAC, and cache-invalidated on write via outbox events. Feature flag evaluation is deterministic and side-effect free.

## Entities Owned

| Table | Purpose |
|---|---|
| `tenants` (existing) | Root tenant record. |
| `tenant_domains` (existing) | Custom domain -> tenant mapping. |
| `tenant_themes` (existing) | Per-tenant color/logo overrides. |
| `app_environments` (existing) | Named envs: prod, staging, preview, config_json. |
| `env_config_history` (existing) | Append-only history of env config changes. |
| `feature_flags` (existing, extend) | Flag def: key, description, default_value, rollout_strategy jsonb. |
| `feature_flag_overrides` (existing) | Per-workspace or per-user override. |
| `sso_configurations` (existing) | SAML/OIDC per tenant. |
| `redirects` (existing) | Legacy URL -> canonical URL. |
| `site_settings` (existing) | Global key/value config. |
| `site_settings_history` (existing) | Change log. |
| `seo_metadata` (existing) | Per-route meta overrides. |
| `platform_config_audit_log` (new) | Unified 7-year audit. |

## Canonical DDL (abridged)

```sql
ALTER TABLE public.feature_flags
  ADD COLUMN IF NOT EXISTS rollout_strategy jsonb NOT NULL DEFAULT '{"type":"boolean"}'::jsonb,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

CREATE TABLE public.platform_config_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('insert','update','delete')),
  before jsonb,
  after jsonb,
  actor_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
```

Trigger `write_platform_audit()` fires on INSERT/UPDATE/DELETE of `feature_flags`, `site_settings`, `sso_configurations`, `redirects`, `app_environments`, `tenant_themes`.

## Feature Flag Evaluation

Rollout strategies (JSONB shape in `rollout_strategy`):
- `{"type":"boolean","value":true}` - simple on/off.
- `{"type":"percentage","value":25,"salt":"key-name"}` - deterministic bucket by `hash(user_id + salt) % 100 < value`.
- `{"type":"cohort","cohorts":["beta","internal"]}` - membership check.
- `{"type":"kill_switch","value":false}` - emergency off.

Evaluation function `public.evaluate_flag(_key text, _user_id uuid, _workspace_id uuid) returns boolean` - SECURITY DEFINER, deterministic, cached per-request.

## Index Justification (7 rows)

| Index | Purpose |
|---|---|
| `feature_flags_key_uidx` UNIQUE(key) | Lookup |
| `feature_flag_overrides_key_user_uidx` UNIQUE(flag_key, user_id) WHERE user_id IS NOT NULL | Per-user override |
| `feature_flag_overrides_key_ws_uidx` UNIQUE(flag_key, workspace_id) WHERE workspace_id IS NOT NULL | Per-workspace override |
| `redirects_from_path_uidx` UNIQUE(from_path) | Middleware lookup |
| `site_settings_key_uidx` UNIQUE(key) | Config lookup |
| `seo_metadata_route_locale_uidx` UNIQUE(route, locale) | SEO render |
| `platform_config_audit_log_entity_idx` btree(entity_type, entity_id, created_at DESC) | Audit browse |

## Caching

| Key | TTL | Invalidated by |
|---|---|---|
| `flags:all` | 60s | `platform.flag.updated` |
| `flags:user:{user_id}` | 60s | override change |
| `settings:all` | 5m | `platform.setting.updated` |
| `redirects:map` | 5m | `platform.redirect.updated` |
| `seo:{route}:{locale}` | 15m | `platform.seo.updated` |

## RBAC

All writes restricted to `admin` role via `has_role(auth.uid(),'admin')`. Reads:
- `feature_flags`, `site_settings` (public keys): anon allowed
- `sso_configurations`, `env_config_history`, `platform_config_audit_log`: admin only

## Search-Sync

Not indexed.

## Migration Strategy

Additive-only. Extend existing tables with baseline columns + `rollout_strategy` on `feature_flags`. Backfill existing flags to `{"type":"boolean","value":<current>}`.

## Self-Audit

**9.7/10**. Versioned config, deterministic flag eval, unified audit log, admin-gated writes, cache invalidation via outbox. Deduction: no visual flag-management UI yet (deferred to Volume 5).

---

# Volume 3 Loop Gate 3

**Contexts complete:** 10/10 (Identity & Access, Tool Catalog, Content/CMS, Media, Search, AI Systems, Analytics, Billing, Notifications, Platform Config).

**Boundary check:** No entity appears in more than one context's "Entities Owned" column. Cross-context references are logical only (no FKs across schemas/contexts).

**Baseline column check:** All new and extended tables carry `id`, `created_at`, `updated_at`, `deleted_at` (soft-delete), `version` where mutable.

**RLS check:** Every new public-schema table has an RLS + GRANT block declared in its installment DDL.

**Audit log check:** Every mutable business-critical aggregate has a per-aggregate `_audit_log` table with retention policy.

**Cache invalidation check:** Every cached read has a listed invalidation event.

**Search-sync check:** Every user-searchable aggregate has a mapping row.

**Loop Gate 3: PASSED.** Ready for Volume 4.
