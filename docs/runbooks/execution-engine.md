# Execution Engine Runbook

## Health
`GET /functions/v1/execution-run/health` returns `{ status: "ok" }`.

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
