# Execution Engine Runbook

## Health probes

- **Liveness**: `GET /functions/v1/execution-run/health` → `{ status: "ok" }` when the process is up.
- **Live SLO snapshot**: `GET /functions/v1/execution-health` returns queue depth, oldest pending job age, 24h error rate, 24h DLQ rate, 24h cache-hit ratio, and the current verdict (`ok | warn | degraded`). This is the source of truth for the status page and admin gauges.

## Common alerts

### DispatchLagBreach
Workers can't keep up. Check `execution_jobs` where `status='pending' AND created_at < now() - interval '30s'`. Scale worker cron frequency or investigate poison jobs (high `attempt` on same execution).

### DeadLetterSpike
Rising `execution.dead_lettered` events. Query recent failures:
```sql
SELECT tool_slug, error->>'code' AS code, count(*)
FROM tool_executions WHERE status='dead_lettered' AND created_at > now() - interval '1h'
GROUP BY 1,2 ORDER BY 3 DESC;
```
If a single tool dominates, disable via `tools.is_active=false` or admin override.

### WorkerHeartbeatMissing
`pg_cron` execution-worker schedule stopped invoking. Check `cron.job_run_details` for failures, verify `PUMP_INVOKE_SECRET`, redeploy the edge function.

### OutboxLag
Domain events not draining. Check `outbox-pump` invocation logs; retry with `UPDATE outbox_events SET status='pending', next_attempt_at=now() WHERE status='failed'`.

---

## Playbooks

### Stuck job (leased but not progressing)

Symptoms: a single `execution_jobs.id` stays in `status='leased'` for longer than `lease_seconds`, execution row stays `running`.

1. Identify:
   ```sql
   SELECT id, execution_id, worker_id, leased_at, lease_expires_at, attempt
   FROM execution_jobs
   WHERE status = 'leased' AND lease_expires_at < now();
   ```
2. Reclaim automatically: `SELECT public.reclaim_stale_execution_jobs();`
3. If the same job re-leases and re-stalls, it's a poison message — see next.
4. If the underlying execution has partial artifacts, they remain in `execution_artifacts` and become orphaned on re-run; garbage-collector cleans them within 24h.

### Poison message (crashes every worker that claims it)

Symptoms: one execution's job flips `pending → leased → pending` repeatedly, `attempt` climbs without success.

1. Find it:
   ```sql
   SELECT j.id, j.execution_id, j.attempt, e.tool_slug, e.error
   FROM execution_jobs j JOIN tool_executions e ON e.id = j.execution_id
   WHERE j.status = 'pending' AND j.attempt >= 3
   ORDER BY j.attempt DESC LIMIT 20;
   ```
2. Quarantine the single job (do NOT delete history):
   ```sql
   UPDATE execution_jobs SET status='dead_lettered' WHERE id = '<job-uuid>';
   UPDATE tool_executions SET status='dead_lettered',
     error = jsonb_build_object('code','poison','message','manually quarantined')
   WHERE id = '<execution-uuid>';
   ```
3. Capture the payload for offline reproduction, then file a bug with `tool_slug`, `params_hash`, and the error object.
4. If the same shape recurs across tools, disable the affected `tool_slug` by flipping `execution_engine.tool.<slug>` to `is_enabled=false` in the admin console.

### Quota storm (one user or tenant floods the queue)

Symptoms: `execution_quota_usage.executions_count` spiking for one `user_id` or `tenant_id`; latency budget burning.

1. Identify offenders:
   ```sql
   SELECT user_id, tool_slug, sum(executions_count) AS runs
   FROM execution_quota_usage
   WHERE period_month = date_trunc('month', now())
   GROUP BY 1,2 ORDER BY 3 DESC LIMIT 20;
   ```
2. Add a temporary rate-limit override to slow them down:
   ```sql
   INSERT INTO execution_admin_overrides(scope_type, scope_id, override_type, multiplier, reason, granted_by, expires_at)
   VALUES ('user','<uuid>','rate_limit_multiplier',0.1,'quota storm mitigation', auth.uid(), now() + interval '1h');
   ```
3. If abusive, revoke their subscription in `subscriptions` and let the validate gate block new runs. Their queued jobs will fail with `subscription_inactive` on next dispatch.
4. Post-incident, refund credits with an `execution_admin_overrides.override_type='credit_grant'` row.

### Cache stampede (mass miss on a hot cache key)

Symptoms: cache-hit ratio drops from ~40% to near-zero after a deploy or TTL flush; latency and cost surge.

1. Confirm:
   ```sql
   SELECT count(*) FROM execution_result_cache;
   SELECT tool_slug, count(*) FROM tool_executions
   WHERE created_at > now() - interval '15m' AND (metadata->>'cache_hit')::bool IS NOT TRUE
   GROUP BY 1 ORDER BY 2 DESC;
   ```
2. If cache was intentionally invalidated, do a controlled warm-up: replay the top 100 params from the previous window into a low-priority queue lane by calling `/v1/executions/:id/retry` on cached-succeeded historical runs.
3. Add a coalescing hint: for `serverOnly` tools whose cost > 100ms, keep a per-key in-flight lock so concurrent misses share one worker call. Implement in the worker via `pg_advisory_xact_lock(hashtext(cache_key))` inside `dispatchServerTool`.
4. If the stampede is external (e.g. embed traffic), temporarily lower the master rollout percentage in `/admin/execution` while the cache refills.

### Webhook backlog (outbox drains but subscribers lag)

Symptoms: `webhook_deliveries.status='pending'` count grows, subscriber `last_success_at` stalls.

1. Inspect per-endpoint:
   ```sql
   SELECT subscriber_id, count(*) FILTER (WHERE status='pending') AS pending,
          count(*) FILTER (WHERE status='failed')  AS failed,
          max(created_at) AS newest
   FROM webhook_deliveries
   WHERE created_at > now() - interval '1h'
   GROUP BY 1 ORDER BY 2 DESC LIMIT 10;
   ```
2. If a single subscriber is failing, mark it as `disabled=true` in `webhooks` — the pump skips disabled rows and stops burning retry budget.
3. Bulk-retry a limited window of failed deliveries:
   ```sql
   UPDATE webhook_deliveries
   SET status='pending', next_attempt_at=now(), attempts=greatest(0, attempts-1)
   WHERE status='failed' AND updated_at > now() - interval '30m'
   LIMIT 500;
   ```
4. Scale the pump: bump `pg_cron` frequency for `webhook-delivery-pump` or increase its batch size.

---

## Admin quota override
Grant a bypass:
```sql
INSERT INTO execution_admin_overrides(scope_type, scope_id, override_type, reason, granted_by, expires_at)
VALUES ('user', '<user-uuid>', 'quota_bypass', 'Enterprise customer', auth.uid(), now() + interval '30d');
```
Multiplier (2x normal limits for a tenant):
```sql
INSERT INTO execution_admin_overrides(scope_type, scope_id, override_type, multiplier, granted_by)
VALUES ('tenant','<tenant-uuid>','quota_multiplier', 2, auth.uid());
```

## Cache invalidation
```sql
DELETE FROM execution_result_cache WHERE tool_slug = '<slug>';
```

## Emergency master kill-switch
Flip `execution_engine.enabled` to `is_enabled=false` in `/admin/execution` — non-admins immediately fall through to the legacy client-side path (`useToolRun`) and no new server-only runs are accepted.
