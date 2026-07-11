# Volume 9 - Installment 1: Platform Operations

## ADR-024 (accepted)

Volume 9 owns the operational surface: feature flags at runtime, environment configuration, service health, incident response, and the outbox/dispatch worker fleet. It is the seam between build-time code and run-time behavior. Every knob is auditable, every toggle is reversible, and every rollout is observable.

## Bounded Contexts

| Context | Owns | Consumers |
|---|---|---|
| `feature_flags` | `feature_flags`, `feature_flag_overrides` | All app code via `useFeatureFlags` |
| `env_config` | `app_environments`, `env_config_history` | Edge functions, admin console |
| `service_health` | `service_slos`, `service_alert_rules`, `service_alert_events`, `service_events`, `service_logs` | Status page, on-call |
| `outbox_worker` | `outbox_events`, `notification_dispatch_jobs`, `workflow_instances` | All producer contexts |
| `platform_config` | `site_settings`, `site_settings_history`, `platform_config_audit_log` | Marketing surfaces, legal pages |

## Rollout Model

Flags evaluate against a resolution order (per-user override > per-workspace override > percentage rollout > global default). Every evaluation is memoized per request and TTL-cached client-side for 30s. Percentage rollouts use a stable murmur3 hash of `(flag_key, subject_id)` so a user never flickers between variants during a rollout window.

```
resolve(flag, subject) =
  override(subject.user_id, flag) ??
  override(subject.workspace_id, flag) ??
  bucket(subject.user_id, flag.rollout_pct) ??
  flag.default
```

Kill-switch flags bypass the cache and read straight from Postgres so incidents can be contained in seconds. Every write to `feature_flags` or `feature_flag_overrides` emits `platform.flag.changed` on the outbox and logs to `platform_config_audit_log`.

## Environment Configuration

`app_environments` holds one row per (env, key). Writes are admin-only, journaled to `env_config_history`, and never expose secret values in list endpoints (values are redacted server-side; only the last-modified timestamp and actor are returned). Secrets live in Supabase Vault; this table stores only non-secret operational knobs (feature toggles, timeouts, rate limits, allowlists).

## Service Health

`service_slos` defines the objectives (target %, window, error budget). `service_events` records raw pings. Nightly rollup produces burn-rate signals; `service_alert_rules` fires into `service_alert_events` when burn exceeds threshold. Public status page reads a materialized snapshot via `get_public_status_snapshot()` so incidents never expose internal metrics.

## Outbox Worker

The outbox is a Postgres queue. Workers poll `outbox_events WHERE status = 'pending' ORDER BY created_at LIMIT 100 FOR UPDATE SKIP LOCKED`, dispatch to the target handler (webhook, email, in-app), and transition to `sent` or `failed` with exponential backoff (30s, 2m, 10m, 1h, 6h). After 5 failed attempts the event moves to `dead_letter` and pages on-call. Admins can replay from `/admin/outbox` (v7).

## Incident Response

Every P1/P2 incident opens a `service_alert_event` with severity, service, first_seen, and correlation id. On-call acknowledges via admin console (writes `acknowledged_at`, `acknowledged_by`). Resolution writes `resolved_at` plus a short postmortem link. All state transitions are audited; MTTR is a first-class SLO.

## Authorization

| Action | Required permission |
|---|---|
| Read flag list | authenticated |
| Read flag value for self | authenticated |
| Create/update flag | `flag:manage` (admin) |
| Set per-user override | `flag:manage` |
| Read env config (redacted) | `admin.access` |
| Write env config | `admin.access` + step-up (recent auth < 15m) |
| Ack/resolve incident | `admin.access` |
| Replay outbox event | `admin.access` |

## SLOs

| Signal | Target |
|---|---|
| Flag evaluation p99 | < 5ms (cached), < 40ms (uncached) |
| Outbox dispatch lag p95 | < 30s |
| Incident ack MTTA | < 5m business hours, < 15m off-hours |
| Status page freshness | < 60s |

## Failure Modes

- **Flag cache stampede** | Single-flight per key + jittered TTL prevent thundering herd.
- **Outbox back-pressure** | Worker concurrency scales with pending depth; alerts fire when depth > 1000 for > 5m.
- **Env config poison value** | All writes require a shape schema; malformed writes rejected at API layer before DB.
- **Alert storm** | Alert rules group by (service, rule_id) with a 5m dedup window.

## Loop Gate 9

Domain model, rollout algorithm, worker contract, incident state machine documented. Kill-switch semantics + audit trail locked. Pending: dead-letter replay UX and cross-region failover playbook (deferred to Volume 10).

## Self-Audit

**9.4/10**. Rollout math is deterministic and cache-safe, outbox has bounded retries + DLQ, every write is audited. Deductions: no formal chaos-test schedule captured yet; alert-fatigue metrics defined but not instrumented.
