# 5. File Management

## 1. Purpose & scope
Store user- and system-owned binary artifacts (avatars, blog media, project files, tool outputs). Enforce per-workspace quotas, virus scanning, and short-lived signed access.

## 2. Non-goals
- Long-term archival cold storage (out of scope; use Storage lifecycle rules when needed).
- Video transcoding (module 15 or dedicated integration).

## 3. Domain model
```
Storage buckets:
  project-files  (private)
  avatars        (public read)
  blog-media     (public read)
  tool-outputs   (private, 24h TTL)

public.project_files(id, workspace_id, project_id, path, size_bytes, mime_type, checksum_sha256, virus_scan_status, created_by)
```
Invariants:
- `path` inside `project-files` MUST begin with `{workspace_id}/`.
- Every upload row has a matching Storage object; nightly reconciliation deletes orphans.
- `virus_scan_status` starts `pending`, transitions to `clean` or `infected`; only `clean` files are downloadable.

## 4. Data model
`project_files` as above plus `updated_at`, `soft_deleted_at`. Indexes: `(workspace_id, project_id, created_at desc)`, partial `(virus_scan_status) WHERE virus_scan_status='pending'`.

Quotas: `plan_features` row `storage.max_bytes_per_workspace` (Free 1GB, Pro 50GB, Enterprise 1TB). Enforced by trigger on insert summing `size_bytes` filtered by workspace.

## 5. RLS & authorization
- Storage bucket policies delegate to `is_workspace_member(workspace_id, auth.uid())` extracted from `storage.foldername(name)[1]::uuid`.
- `project_files` mirrors the same rule.
- Signed URLs generated server-side only (edge function `files-sign`) to allow audit + rate limit.

## 6. API surface
- `POST /files/sign-upload { workspace_id, project_id, filename, mime_type, size_bytes }` → returns `{ upload_url, path, expires_in }`. Server pre-validates quota and MIME allow-list.
- `POST /files/complete { path, checksum_sha256 }` → inserts `project_files` row, enqueues scan.
- `GET /files/sign-download?path=...` → 5-min signed URL, audit log entry.
- `DELETE /files/:id` → soft-delete row, Storage object queued for hard-delete in 24h.

## 7. State & caching
Uploader hook `useUpload()` streams via `fetch` with `AbortController`; retries with exponential backoff on 5xx. No client caching of file bytes.

## 8. UX surfaces
- Project detail page: dropzone, list, download, delete.
- Storage usage indicator in workspace settings.

## 9. Background jobs
- `virus_scan_worker` (edge function on Storage `INSERT` webhook): downloads object, streams to ClamAV via `standard_connectors--call_gateway_connection` (or self-hosted scanner behind `CLAMAV_URL` secret), updates status.
- Nightly `orphan_reconciliation`: diff Storage listing vs `project_files`, delete orphans older than 24h.
- Daily `hard_delete_worker`: purge Storage for `soft_deleted_at < now() - 24h`.

## 10. Observability
- `files.upload{status}` counter, `files.upload.bytes` histogram.
- `files.scan.duration`, `files.scan.result{clean,infected}`.
- Alert: infected rate > 1% (likely scanner false-positive).

## 11. Security & privacy
- MIME allow-list per bucket; extension is not trusted.
- `Content-Disposition: attachment` on signed download URLs.
- No public listing; signed URLs only.
- Checksums verified server-side on `complete`; mismatch rejects the row.

## 12. Performance & scale targets
- Sign-upload p95 < 150 ms.
- Concurrent uploads per workspace: 20.
- Scan latency p95 < 30s for objects ≤ 25 MB.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Scanner outage | files stuck in `pending`; UI shows "scanning"; retry queue with backoff; alert after 15 min |
| Quota race condition | trigger uses `FOR UPDATE` on aggregate row; rejects overflow |
| Client aborts upload | orphan job cleans up |

## 14. Testing
- Contract tests against Storage mock.
- Fuzz MIME sniffing (magic bytes) vs claimed type.
- Load test: 100 concurrent 10 MB uploads.

## 15. Rollout & migration
Bucket `project-files` already provisioned. Add `avatars`, `blog-media`, `tool-outputs` in migration with public/private flags.

## 16. Cost model
Storage $0.021/GB-month, egress $0.09/GB. Signed URL requests free. Scanner: ClamAV self-hosted (fixed VM) or Cloudmersive per-scan (~$0.001).

## 17. Open questions
- Client-side E2E encryption for enterprise workspaces? Deferred; requires key management design.
- Deduplication by checksum? Deferred; low expected duplication rate.
