# File Platform (Phase 4 / Module 10)

Client-side, privacy-preserving file management for TheDocTools. Users
upload artifacts to their own storage paths; every read/write goes through
Edge Functions that enforce auth, quota, virus-scan status, and audit logging.

## Architecture

```
Browser (SDK) ──▶ file-upload-init ──▶ signed PUT URL
             │
             └──▶ PUT to bucket/<user_id>/<path>
             │
             └──▶ file-upload-complete ──▶ file_assets + file_versions row
```

- **Buckets** (private): `user-files`, `tool-outputs`, `temp-uploads`, `file-previews`
- **Path isolation**: storage RLS enforces `bucket/<user_id>/...`
- **Registry**: `file_assets` (aggregate root), `file_versions`, `file_folders`,
  `file_permissions`, `file_shares`, `file_upload_sessions`, `file_events`,
  `file_quota_usage`, `file_lifecycle_rules`.

## Edge Functions

| Function | Purpose |
| --- | --- |
| `file-upload-init` | Auth + quota check, create session, sign upload URL |
| `file-upload-complete` | Register asset + version, bump quota, emit event |
| `file-download` | Access check, quarantine gate, sign download URL |
| `file-delete` | Soft delete by default; hard delete removes storage |
| `file-lifecycle-tick` | Cron worker: expire sessions, apply retention rules |

## Client SDK

```ts
import { uploadFile, getDownloadUrl, deleteFile, listFiles, getQuota } from "@/lib/files";
```

- `uploadFile(file, { bucket, folderId, onProgress, signal })`
- `getDownloadUrl(assetId)`
- `deleteFile(assetId, hard=false)`
- `listFiles({ folderId, limit, offset })`
- `getQuota()`

React hooks: `useFileAssets`, `useFileUploader`, `useFileQuota`.

UI components: `<FileUploader />`, `<FileBrowser />`, `<QuotaMeter />`.

## Observability

Every SDK operation is wrapped in `withTiming(op, ...)` which emits a
structured log line via `logger.info` / `logger.warn`:

```
file.upload.success  { duration_ms, bytes, bucket }
file.upload.error    { duration_ms, error_code, bucket }
file.download.*
file.delete.*
```

Warn-level events land in `error_reports`; info-level events stay in the
console + browser log drain. Suggested SLOs:

- Upload success rate ≥ 99% (rolling 7d)
- Upload p95 duration ≤ 8s for files ≤ 25 MB
- Download URL p95 latency ≤ 500ms

## Testing

- Unit tests: `src/lib/files/__tests__/client.test.ts` (Vitest + jsdom)
- Edge-function tests: co-located `*_test.ts` under `supabase/functions/<name>/`
- E2E: covered by tool-execution smoke tests where files are the input surface

## Security

- All buckets private; storage RLS pins objects to `<bucket>/<user_id>/...`
- Downloads gated on virus-scan status (`clean` or `skipped`)
- Soft delete keeps rows for audit; hard delete purges storage and updates quota
- All state mutations write a row to `file_events`

## Runbook

- **Stuck upload session**: `file-lifecycle-tick` expires sessions older than
  their `expires_at`; run manually via the function URL to force a sweep.
- **Quota drift**: recompute from `file_versions` sum of `size_bytes` grouped
  by `owner_id` and upsert `file_quota_usage`.
- **Quarantine**: mark `file_assets.virus_scan_status = 'infected'`; downloads
  will refuse to sign URLs.
