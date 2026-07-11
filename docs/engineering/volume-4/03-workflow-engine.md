# Volume 4 | Workflow Engine + Auth Hardening

## Purpose

Generic content-lifecycle engine used by CMS, AI publishing, GDPR requests, and any future approval flow. Plus refresh-token rotation with reuse detection and org-scoped tenancy tables.

## Tables

### `org_memberships`
Per-user role inside an org (separate from global `user_roles`, per Volume 1 security rule).

- `org_id`, `user_id`, `role` (`owner|editor|viewer`), `invited_by`, `accepted_at`.
- Unique `(org_id, user_id)`.

### `refresh_tokens`
Rotation chain with reuse detection.

- `user_id`, `token_hash`, `parent_id` (nullable, references prior in chain), `issued_at`, `expires_at`, `revoked_at`, `revoked_reason`, `user_agent`, `ip`.
- On rotate: mark old row revoked, insert new referencing parent.
- On reuse of a revoked token: revoke entire chain, alert.

### `workflow_definitions`
Reusable state machine per content type.

- `slug` unique, `content_type` (`tool|page|blog_post|ai_run|gdpr_request|...`), `states jsonb`, `transitions jsonb`, `approval_rules jsonb`, `version int`, `active bool`.

### `workflow_instances`
Live instance attached to a target row.

- `definition_id`, `target_type`, `target_id`, `org_id`, `current_state`, `initiated_by`, `assigned_to`, `due_at`, `metadata jsonb`.

### `workflow_transitions`
Immutable audit trail.

- `instance_id`, `from_state`, `to_state`, `actor_id`, `action`, `reason`, `occurred_at`, `request_id`.

### `idempotency_keys`
POST replay protection (V6 dependency, ships here to unblock).

- `key` (unique), `user_id`, `endpoint`, `request_hash`, `response_status`, `response_body jsonb`, `expires_at` (24h).

## RLS Summary

- `org_memberships` | members read own row; owners read/write within org; admins read all.
- `refresh_tokens` | owner-only read (via security-definer function); no direct client writes.
- `workflow_definitions` | admin/moderator read+write; authenticated read active definitions.
- `workflow_instances` | actor, assignee, and org members with `approver` capability read; service_role writes; state transitions via SECURITY DEFINER `workflow_transition()`.
- `workflow_transitions` | read follows instance visibility; insert only via `workflow_transition()`.
- `idempotency_keys` | owner-only read; service_role writes.

## Functions

- `public.workflow_transition(instance_id, action, reason)` | SECURITY DEFINER; validates transition against definition, appends to `workflow_transitions`, updates instance state, emits outbox event `workflow.instance.transitioned`.
- `public.rotate_refresh_token(old_hash, new_hash, ua, ip)` | SECURITY DEFINER; detects reuse, revokes chain on breach.
- `public.has_org_role(_user, _org, _role)` | SECURITY DEFINER; mirror of `has_role` scoped to org.

## Grants

Every table receives explicit `GRANT` to `authenticated` (limited) and `service_role` (full). No `anon` grants | all workflow surfaces require auth.

## Notes

- Cross-context references stay logical | `target_id` is opaque UUID, no FK.
- Outbox event on every state transition so notifications / analytics react without coupling.
