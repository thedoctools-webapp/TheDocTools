# File Platform Runbook

Operational guide for the DocTools File Platform. Companion to `docs/architecture/05-files.md` and `docs/architecture/20-file-platform.md`.

## Quick reference

| Signal | Where | Threshold |
| --- | --- | --- |
| Upload success | `file_events` op=`upload` 24h | ≥ 99% |
| Download success | `file_events` op=`download` 24h | ≥ 99.5% |
| Delete success | `file_events` op=`delete` 24h | ≥ 99.5% |
| Upload p95 | `file_events.duration_ms` | ≤ 8000 ms |
| Download p95 | `file_events.duration_ms` | ≤ 1500 ms |

SLO source of truth: `ops/slo/file-platform.yml` + `src/lib/files/slo.ts`.
Admin observability panel: `/dashboard/admin` → Observability tab → File Platform.

## Common incidents

### 1. Stuck uploads (`file_upload_sessions.status='pending'` piling up)
Likely cause: client abandoned after `file-upload-init` returned. `file-lifecycle-tick` cron sweeps sessions older than 24h.
Manual triage:
1. Query `select count(*), min(created_at) from file_upload_sessions where status='pending'`.
2. If backlog > 1k, invoke `file-lifecycle-tick` manually via admin.
3. Confirm quota view (`file_quota_usage`) reconciles.

### 2. Quota drift (usage vs. sum of asset sizes)
Cause: partial deletes bypassed the trigger, or a hard-delete without event log.
Fix: run `refresh materialized view file_quota_usage` (if MV) or the reconciliation SQL in `docs/architecture/20-file-platform.md#runbook`.

### 3. Virus scan queue backlog
Symptom: `virus_status='pending'` count grows.
1. Check `CLAMAV_WEBHOOK_URL` secret is set and endpoint healthy.
2. Retry via admin **Quarantine Panel → Re-scan** on a sample.
3. If webhook is down, edge function `file-virus-scan` returns 200 but leaves `pending`; downloads are already blocked so no data at risk.

### 4. Infected file reported by user
1. Confirm `virus_status='infected'` on the asset.
2. **Quarantine Panel → Hard delete** the asset.
3. Notify uploading user via `send-email` template `file-quarantine-notice`.
4. Log an entry in `audit_logs` (auto by edge function).

### 5. SLO breach alert
Panel shows red on an op:
1. Correlate with `edge_function_logs` for the same window.
2. Check Storage provider status page.
3. If sustained > 15 min, disable uploads via `site_settings.files.uploads_enabled=false` (client honors the flag).

## Deploy checklist

Before rolling changes to `supabase/functions/file-*`:
- `bunx vitest run src/lib/files` passes
- `npx playwright test tests/e2e/file-platform.spec.ts` passes
- Preview run of `k6 run tests/load/file-platform.k6.js` at low ramp
- Migration reviewed for `GRANT` + RLS on new tables

## Ownership

- Primary: platform team
- Escalation: admin `asifvy1@gmail.com`
- On-call rotation: see `ops/status/instatus.yml`
