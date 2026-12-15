# Phase 2 Stage 2C | Scheduled tasks | 2026-12-15

Scope: only the two pre-approved changes. No history deleted, no task removed, nothing published.

## 1. Changes made

| Task | Before | After | Result |
|---|---|---|---|
| Notification dispatch | Every minute, every call refused ("Sign in required") | New task `notification-dispatch-5m`, every 5 minutes, managed credential. Old task `notification-dispatch-every-minute` paused, not deleted | Verified |
| Outbox fan-out (`outbox-fanout-every-minute`) | Every minute | Every 5 minutes (name unchanged) | Verified (timing only) |

## 2. Evidence (scheduler responses, 15:10 to 16:20 UTC)

- Notification dispatch: 15 runs, one every 5 minutes. 12 answered 200 with `{"processed":0,"sent":0,"skipped":0,"failed":0}`; 3 hit the scheduler's 5-second wait limit (15:30, 15:40, 16:00). No refusals.
- The paused old task made no calls in that window.
- History growth from these two tasks falls from about 2,880 rows a day to about 576.

## 3. Status by item

| Item | Status |
|---|---|
| Notification task accepted by its handler | Verified |
| Notification task delivers a real queued notification | Not Tested (queue was empty in every run) |
| Outbox fan-out runs every 5 minutes | Verified (schedule list) |
| Outbox fan-out success per run | Not Tested (run history cannot be read from here) |
| 3 of 15 notification runs exceeded the 5-second wait | Partially Verified: the scheduler stopped waiting; whether the handler finished is not recorded |

## 4. Found, not changed

1. `execution-rollout-guard-5m` (runs every 15 minutes) is refused on every run ("Unauthorized", 5 of 5 in the window). It still sends an old credential. The guard that pauses a faulty tool rollout is therefore not running. Repair is the same as for the notification task. Requires Approval.
2. The old paused notification task is still listed. Removing it deletes a schedule. Requires Approval.
3. Task names no longer match their timing (`outbox-fanout-every-minute`, `execution-rollout-guard-5m`). Cosmetic; left.

## 5. Still waiting for approval

- Deleting scheduled-task history older than 7 days (not reversible).
- Items 1 and 2 above.

## 6. Same-rule check of every scheduled task

Rule: a scheduled task must be accepted by the job it calls; a refused task does no work.

Limits of the evidence: only the new notification task is on the managed credential. The scheduler keeps responses for about 6 hours (oldest record 10:21 UTC today), and run history and function request logs cannot be read from here, so tasks that ran overnight left nothing to inspect.

| Task | Calls a guarded web job | Status |
|---|---|---|
| notification-dispatch-5m | yes | Verified accepted |
| execution-rollout-guard-5m | yes | Failed: refused on every run |
| finops-rollup-daily | yes (definition read) | Not Tested |
| content-stale-report-weekly, archive-audit-logs-daily, ai-agent-runs-digest-daily, error-groups-weekly-digest, webhook-health-digest-weekly, ai-cost-monthly-digest, restore-drill-monthly, marketplace-install-rollup-daily, web-vitals-rollup-daily, analytics-rollup-daily | likely (a guarded job of the same name exists; the task definition cannot be read) | Not Tested, at risk of the same refusal |
| p11_rls_self_test_weekly, data_retention_nightly, tool_metrics_daily_rollup | no, database routine (definition read) | Not affected by this rule |
| purge-service-logs-daily, purge-api-request-logs-daily, purge-error-reports-weekly, purge-outbox-dispatched-daily, notification-retention-nightly, track-apply-retention, outbox-fanout-every-minute | no web call seen in the 6-hour window for outbox fan-out; the others not determined | Not Tested |

Nothing in this section was changed: every repair here is a schedule change and Requires Approval.
