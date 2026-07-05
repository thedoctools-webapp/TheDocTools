# 12. Settings & Feature Flags

## 1. Purpose & scope
Two related surfaces:
- **Site settings** — global configuration (brand name, support email, marketing toggles).
- **Feature flags** — targeted rollout of code paths with per-user/workspace overrides and percentage-based canaries.

## 2. Non-goals
- Per-tenant theming (module 16).
- A/B experimentation with statistical analysis (deferred; flags provide the mechanism, not the stats).

## 3. Domain model
```
site_settings(key text PK, value jsonb, category, description, updated_by, updated_at)
feature_flags(id, key UNIQUE, description, enabled bool, rollout_percentage int, targeting jsonb, updated_by, ...)
feature_flag_overrides(id, flag_id, subject_type ENUM('user','workspace','tenant'), subject_id, enabled bool)
```
Invariants:
- `rollout_percentage` in [0,100].
- Overrides take precedence over percentage/targeting.
- Flag keys are dot-namespaced (`ai.premium`, `cms.mdx.server_compile`), stable, never renamed.

## 4. Data model
Indexes: `feature_flag_overrides(flag_id, subject_type, subject_id)` UNIQUE; `feature_flags(key)` UNIQUE.

## 5. RLS & authorization
- `site_settings`: SELECT anon (filtered to public keys via `is_public` bool), UPDATE `settings.write`.
- `feature_flags`, `feature_flag_overrides`: SELECT authenticated; write `flags.write`.

## 6. API surface
- Client: `useFeatureFlag(key)` returns boolean.
- Server: `is_enabled(_flag_key, _user_id, _workspace_id, _tenant_id)` SECURITY DEFINER function encoding precedence: override > targeting rule (match on role, plan, tenant) > `enabled && hash(user_id||flag_key) < rollout_percentage`.

## 7. State & caching
Client fetches all flags for current user in one query on session hydrate; refresh on realtime channel `feature_flags:*` and on `USER_UPDATED`.

## 8. UX surfaces
- `/admin/flags` — list, edit, override management.
- `/admin/settings` — site settings grouped by category.
- Per-flag rollout timeline chart (module 6 events feed).

## 9. Background jobs
- Nightly `flag_hygiene`: warn about flags with `enabled=true` and `rollout_percentage=100` older than 60 days — candidates for cleanup.
- Emit `flag.evaluated{key,result}` sampled events for analytics.

## 10. Observability
- `flag.rollout_percentage` gauge per flag.
- Alert: flag toggled without audit_log entry (should never happen).

## 11. Security & privacy
- Flag values are non-secret; do not embed API keys.
- Public site_settings served without auth; sensitive ones behind auth + permission.

## 12. Performance & scale
- Single query on hydrate; per-flag lookup O(1) in memory.
- `is_enabled` < 1 ms.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Flag lookup fails | default to disabled (fail closed) |
| Percentage rollout jumps due to hash change | hash uses stable `user_id`; never seeded on session |

## 14. Testing
- Unit: `is_enabled` matrix (override, targeting, percentage).
- E2E: toggle flag in admin, verify UI in second browser context.

## 15. Rollout & migration
Existing tables in place. Add `targeting jsonb` if not present and a linter that enforces dot-namespace keys.

## 16. Cost model
Negligible.

## 17. Open questions
- Full experimentation platform (variant assignment + metrics) — evaluate GrowthBook OSS vs building on this schema.
