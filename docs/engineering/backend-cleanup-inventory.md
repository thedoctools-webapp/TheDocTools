# Backend cleanup inventory (keep / merge / retire)

Date: 2026-09-05. Produced for Steps 4-7 of the backend recovery plan.
Nothing in this file has been deleted yet - it is the review list.

## 0. Facts measured

| Item | Count |
| --- | --- |
| Edge functions deployed | 99 (was 109; 10 idle workers already removed) |
| Cron jobs | 23 (was 53) |
| Public tables | 425 |
| Public tables containing any rows | 72 (all config/seed data only) |
| Public tables completely empty | 353 |
| Admin pages | 76 files / 73 routes |
| Docs markdown | 213 files (4.0 MB) |

Root cause of the outages: sub-minute cron pumps (two at 10s) plus ~20 idle
subsystems all polling the same database. Fixed in Step 3.

## 1. Cron jobs - DONE (Step 3)

Retired (30): all `p9_*` duplicates, duplicate audit archivers and rollups
(`archive_audit_logs_weekly`, `archive-audit-logs-weekly`,
`weekly-audit-archive`, `rollup-events-daily`, `rollup-page-views-daily`,
`purge-events-daily`, `purge-page-views-daily`, `rollup-analytics-hourly`),
`execution-worker-tick`, `webhook-worker-tick`, `webhook-maintenance-tick`,
`webhook-digest-flush`, `ai-agent-scheduler`, `ai-workflow-worker-tick`,
`ai-budget-alerts`, `alert-webhook-retry-pump`, `siem-push`, `slo-compute`,
`tenant-domain-verify`, `track-close-stale-sessions`,
`execution-artifacts-cleanup`, `execution-cache-cleanup`,
`notification-digest`, hourly idempotency/rate-limit purges.

Kept (23): `outbox-fanout-every-minute`, `notification-dispatch-every-minute`,
`execution-rollout-guard` (now every 15 min), and 20 nightly/weekly/monthly
maintenance and rollup jobs.

## 2. Edge functions

### Retire (35 - not called by any app code, cron, or test)

ai-agent-runs-digest, ai-agent-scheduler, ai-budget-alerts,
ai-cost-monthly-digest, ai-run-heavy, alert-webhook-retry-pump, audit-archive,
authz-maintenance, category-events-pump, content-stale-report,
email-lifecycle-tick, error-groups-digest, execution-artifact,
execution-worker, marketplace-install-rollup, mcp-resource,
notification-digest, notification-unsubscribe, notify-maintenance, notify-send,
notify-worker, oauth-device-authorize, oauth-discovery, oauth-introspect,
oauth-par, oauth-protected-resource, oauth-revoke, oauth-userinfo,
webhook-delivery-pump, webhook-digest-pump, webhook-health-digest,
webhook-maintenance, webhook-worker, execution-rollout-guard, siem-push.

Note: `execution-rollout-guard` is called by cron only - keep it if you want
automatic rollback to stay live. Source code stays in the repo for all of
these, so any can be redeployed later.

### Merge (3 pairs -> 3 functions)

| Merge | Into |
| --- | --- |
| notification-dispatch + notify-send + notify-worker | `notifications` |
| analytics-ingest + web-vitals-ingest + track-ingest + monitoring-ingest | `telemetry-ingest` |
| oauth-* helpers (8) | `oauth` (single router) |

### Keep (~28)

Everything the app calls directly: tool execution, file platform, auth/session
helpers, outbox-pump, notification dispatch, compliance bundle, DSR verify,
security-center, tenant/domain verify (on demand), search, AI gateway/run,
health and error reporting.

Target after work: 99 -> ~30 functions.

## 3. Data tables

All 425 tables are empty except 72 that hold only seed/config rows
(permissions, categories, locales, plans, ticket statuses, etc.). There is no
customer data at risk anywhere.

### Retire whole subsystems (no app code touches them)

| Group | Tables | Why |
| --- | --- | --- |
| `mkt_*` | 15 | marketing automation, never wired to UI |
| `pay_*` | 12 | payment ledger - payments were explicitly skipped |
| `notif_*` | 24 | superseded by the simpler `notification*` tables in use |
| `media_*` | 6 | replaced by the file platform (`file_*`) |
| `mon_*` | 17 | only 1 of 17 used; keep that one, drop the rest |
| `cs_*` (partial) | ~10 of 41 | chat/NPS/automation tables with no screens |
| `crm_*` (partial) | ~3 of 11 | automation runs, notes |
| duplicate authz | 8 | `authz_*` duplicates the live `roles`/`permissions` tables |

Roughly 95 tables retired; 330 kept. Every drop goes in a reviewed migration
with row counts shown, and any non-empty table is exported to CSV first.

## 4. Admin pages: 76 -> one console

New structure at `/admin`:

| Section | Absorbs |
| --- | --- |
| Overview | AdminConsole, AdminPanel, AdminDebug |
| Users & access | TeamManagement, WorkspaceSettings, authz/*, SsoAdmin, AdminEnterpriseSso |
| Content | AdminCms, blog calendar, changelog, docs, ContentHealth, categories |
| Tools | AdminToolCatalog, AdminToolPlatform, AdminToolAiOps, AdminCuration, AdminExecutionEngine |
| Health | AdminSre, AdminPerformance, AdminWebVitals, AdminErrorGroups, AdminErrorInspector, AdminDlq, AdminDr, AdminMonitoring |
| Growth & AI | 15 AdminAi* pages, AdminExperiments, AdminGrowth, AdminAnalytics, AdminEventTracking |
| Marketplace | listings, moderation, payouts, developer applications, quotes |
| Security & audit | AdminSecurity, AuditLogsAdmin, AdminAuditExport, AdminCompliance, moderation logs |
| Settings | FeatureFlagsAdmin, TenantsAdmin, AdminI18n, AdminOpenApi, AdminNotifications, webhooks |

Every retired route keeps a redirect to its new home, so no bookmark 404s.

## 5. Repo files to delete

- `extension/`, `extension-firefox/` (38 KB) - never shipped
- `sdks/` (100 KB, 9 language stubs) - none published
- `public/plugins/`, `public/sdk/` - unreferenced
- `docs/content/reports/*` - generated snapshots, regenerable
- `scripts/audit-*`, `scripts/a11y-codemod.ts`, `scripts/editorial-calendar.ts` - one-off codemods already applied
- `docs/engineering/volume-*` - superseded design essays (keep runbooks and ADRs)
- `tests/load/*.k6.js` - no k6 in CI

Verified afterwards by typecheck, unit tests, and the Playwright smoke suite.
